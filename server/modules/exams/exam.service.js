const mammoth = require('mammoth-math');
const wordMath = require('word-math');
const cheerio = require('cheerio');
const { PutObjectCommand } = require('@aws-sdk/client-s3');
const { s3Client, bucketName } = require('../../config/s3');
const crypto = require('crypto');
const JSZip = require('jszip');
const { parseQuestionsFromHtml } = require('./word-parser');

class ExamService {

  /**
   * Parse a .docx file buffer into structured questions.
   * Uploads any embedded images to S3 and replaces them with S3 URLs.
   */
  static async parseWordTemplate(fileBuffer) {
    // Pre-process docx to fix subscript/superscript created via w:position (e.g. Mac/Google Docs shortcuts)
    try {
      const zip = await JSZip.loadAsync(fileBuffer);
      if (zip.file("word/document.xml")) {
        let xml = await zip.file("word/document.xml").async("string");
        
        // Convert <w:position w:val="-X"/> to <w:vertAlign w:val="subscript"/>
        xml = xml.replace(/<w:position w:val="-([0-9]+)"\s*\/?>(?:<\/w:position>)?/g, '<w:vertAlign w:val="subscript"/>');
        
        // Convert <w:position w:val="X"/> (positive) to <w:vertAlign w:val="superscript"/>
        xml = xml.replace(/<w:position w:val="([0-9]+)"\s*\/?>(?:<\/w:position>)?/g, '<w:vertAlign w:val="superscript"/>');
        
        zip.file("word/document.xml", xml);
        fileBuffer = await zip.generateAsync({type: "nodebuffer"});
      }
    } catch (err) {
      console.error("Error pre-processing docx buffer for sub/sup scripts:", err);
    }

    // Custom image converter to upload directly to S3
    const imageConverter = mammoth.images.inline(element => {
      return element.read("base64").then(async base64Str => {
        try {
          const imageBuffer = Buffer.from(base64Str, 'base64');
          const ext = element.contentType.split('/')[1] || 'png';
          const fileName = `exams/questions/${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;

          await s3Client.send(new PutObjectCommand({
            Bucket: bucketName,
            Key: fileName,
            Body: imageBuffer,
            ContentType: element.contentType,
            // ACL: 'public-read' // Uncomment if bucket is not fully public by policy
          }));

          const region = process.env.AWS_REGION || 'ap-south-1';
          const fileUrl = `https://${bucketName}.s3.${region}.amazonaws.com/${fileName}`;

          return { src: fileUrl };
        } catch (err) {
          console.error("Image upload failed:", err);
          return { src: '' };
        }
      });
    });

    // Convert docx to HTML
    const result = await mammoth.convertToHtml({ buffer: fileBuffer }, { convertImage: imageConverter });
    let html = result.value; // The generated HTML

    try {
      const rawMathData = wordMath.read(fileBuffer).maths || [];
      // Modern browsers (Chrome, Edge, Safari) use MathML Core which deprecated and removed <mfenced>.
      // Convert <mfenced open="[" close="]"> to <mrow><mo stretchy="true">[</mo>...<mo stretchy="true">]</mo></mrow>
      const mathData = rawMathData.map(m => {
        if (!m || !m.includes('<mfenced')) return m;
        try {
          const $m = cheerio.load(m, { xmlMode: true, decodeEntities: false });
          let safety = 20;
          while ($m('mfenced').length > 0 && safety > 0) {
            safety--;
            $m('mfenced').each((_, el) => {
              if ($m(el).find('mfenced').length > 0) return;
              const open = el.attribs.open !== undefined ? el.attribs.open : '(';
              const close = el.attribs.close !== undefined ? el.attribs.close : ')';
              const separators = el.attribs.separators !== undefined ? el.attribs.separators.split('') : [','];

              let inner = '';
              $m(el).contents().each((cIdx, child) => {
                if (cIdx > 0 && separators.length > 0) {
                  const sep = separators[Math.min(cIdx - 1, separators.length - 1)].trim();
                  if (sep) inner += `<mo>${sep}</mo>`;
                }
                inner += $m.html(child);
              });

              let replacement = '<mrow>';
              if (open && open.trim()) replacement += `<mo stretchy="true">${open}</mo>`;
              replacement += inner;
              if (close && close.trim()) replacement += `<mo stretchy="true">${close}</mo>`;
              replacement += '</mrow>';

              $m(el).replaceWith(replacement);
            });
          }
          return $m.xml();
        } catch (mErr) {
          console.error('Error converting mfenced in math element:', mErr);
          return m;
        }
      });

      // Use global regex and a function to avoid $ substitution bugs, and handle missing math elements gracefully
      html = html.replace(/&lt;\/thisismath&gt;/g, () => {
        const mathElement = mathData.shift();
        if (mathElement) {
          return `<span class="math-equation" contenteditable="false">${mathElement}</span>`;
        }
        return `<span class="math-equation text-red-500" contenteditable="false">[Math Parse Error]</span>`;
      });
    } catch (err) {
      console.error("Math parse error:", err);
    }

    return parseQuestionsFromHtml(html);
  }
}

module.exports = ExamService;
