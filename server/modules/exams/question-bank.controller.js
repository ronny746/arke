const { pickableQuestionsPipeline, instituteExamIds } = require('./question-sources');
const { checkQuestions } = require('./question-check');
const { loadHomes, placeQuestion } = require('./both-classes-upload');
const QuestionBank = require('./question-bank.model');
const ExamService = require('./exam.service');
const { QuestionClass, QuestionCategory, QuestionChapter, QuestionTopic } = require('./category.model');
const { s3Client, bucketName } = require('../../config/s3');
const { PutObjectCommand } = require('@aws-sdk/client-s3');
const crypto = require('crypto');

exports.uploadDocx = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }

    const { subjectId, classId, bankType } = req.body;
    
    // We only need standard subject fallback if subjectId is not provided
    const fallbackSubjectName = 'General';

    // Call service to parse the buffer (handles images -> S3 and extracts categories)
    const questionsRaw = await ExamService.parseWordTemplate(req.file.buffer);

    // Process categories and create them if they don't exist
    const instituteId = req.user.instituteId;
    const userId = req.user.userId;

    const processedQuestions = [];

    // "Class 11 + 12 (both)": each question goes to its own class.
    const bothClasses = req.body.bothClasses === 'true';
    const homes = bothClasses ? await loadHomes({ subjectName: req.body.subjectName, instituteId }) : [];
    if (bothClasses && !homes.length) {
      return res.status(400).json({ success: false, message: 'This subject was not found in Class 11 or Class 12' });
    }
    const placement = { counts: {}, unsureChapters: [] };

    for (const q of questionsRaw) {
      let subject = null;
      let chapter = null;
      let topic = null;
      let questionClass = null;
      
      const clsName = q.className;
      const sName = bothClasses ? homes[0].subject.name : (q.subjectName || fallbackSubjectName);
      const cName = q.chapterName || 'General';
      const tName = q.topicName || 'General';

      if (bankType !== 'FULL_PAPER' && bankType !== 'PART_PAPER') {
        // Find or Create Class if provided or in question
        if (bothClasses) {
          const placed = placeQuestion({ className: clsName, chapterName: cName }, homes);
          questionClass = placed.home.questionClass;
          subject = placed.home.subject;
          chapter = placed.chapter;
          placement.counts[questionClass.name] = (placement.counts[questionClass.name] || 0) + 1;
          if (placed.unsure && !placement.unsureChapters.includes(cName)) placement.unsureChapters.push(cName);
        } else if (classId) {
          questionClass = await QuestionClass.findOne({ _id: classId, institute: instituteId });
        } else if (clsName) {
          questionClass = await QuestionClass.findOne({ name: clsName, institute: instituteId });
          if (!questionClass) {
            questionClass = await QuestionClass.create({ name: clsName, institute: instituteId, createdBy: userId });
          }
        }

        // Find or Create Subject
        if (subject) {
          // already placed above
        } else if (subjectId) {
          subject = await QuestionCategory.findOne({ _id: subjectId, institute: instituteId });
          if (!subject) throw new Error("Provided Subject not found");
          if (!subject.class && questionClass) {
            subject.class = questionClass._id;
            subject.className = questionClass.name;
            await subject.save();
          }
          if (subject.class && !questionClass) {
            questionClass = await QuestionClass.findById(subject.class);
          }
        } else {
          const subjectFilter = { name: sName, institute: instituteId };
          if (questionClass) {
            subjectFilter.class = questionClass._id;
          }
          subject = await QuestionCategory.findOne(subjectFilter);
          if (!subject) {
            subject = await QuestionCategory.create({ 
              name: sName, 
              class: questionClass ? questionClass._id : undefined,
              className: questionClass ? questionClass.name : undefined,
              institute: instituteId, 
              createdBy: userId 
            });
          } else if (subject.class && !questionClass) {
            questionClass = await QuestionClass.findById(subject.class);
          }
        }

        // Find or create Chapter
        if (!chapter) chapter = await QuestionChapter.findOne({ name: cName, subject: subject._id });
        if (!chapter) {
          chapter = await QuestionChapter.create({ name: cName, subject: subject._id, createdBy: userId });
        }

        // Find or create Topic
        topic = await QuestionTopic.findOne({ name: tName, chapter: chapter._id, subject: subject._id });
        if (!topic) {
          topic = await QuestionTopic.create({ name: tName, chapter: chapter._id, subject: subject._id, createdBy: userId });
        }
      }

      processedQuestions.push({
        type: q.type,
        questionText: q.questionText,
        options: q.options,
        correctAnswerText: q.correctAnswerText,
        marks: q.marks,
        negativeMarks: q.negativeMarks,
        class: questionClass ? questionClass._id : (subject && subject.class ? subject.class : null),
        className: questionClass ? questionClass.name : (subject && subject.className ? subject.className : (q.className || '')),
        subject: subject ? subject._id : null,
        chapter: chapter ? chapter._id : null,
        topic: topic ? topic._id : null,
        subjectName: sName,
        chapterName: cName,
        topicName: tName,
        difficulty: q.difficulty || 'Medium',
        explanation: q.explanation || ''
      });
    }

      // Also upload the original docx to S3 so we can preview it with Office Web Viewer
      let docxUrl = '';
      try {
        const fileName = `exams/papers/${Date.now()}-${crypto.randomBytes(4).toString('hex')}.docx`;
        await s3Client.send(new PutObjectCommand({
          Bucket: bucketName,
          Key: fileName,
          Body: req.file.buffer,
          ContentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        }));
        const region = process.env.AWS_REGION || 'ap-south-1';
        docxUrl = `https://${bucketName}.s3.${region}.amazonaws.com/${fileName}`;
      } catch (uploadErr) {
        console.error("Failed to upload raw docx for preview", uploadErr);
      }

    res.status(200).json({
      success: true,
      message: 'DOCX parsed and categorized successfully',
      data: processedQuestions,
      docxUrl: docxUrl,
      questionCheck: checkQuestions(processedQuestions),
      ...(bothClasses && { placement }),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error parsing DOCX: ' + error.message });
  }
};

// Answers are part of these questions, so this is for admins only.
const wantsExamQuestions = (req) => req.query?.includeExams === '1' && req.user.role !== 'teacher' && req.user.role !== 'student' && Boolean(req.user.instituteId);

// Same rows as getHierarchy's own pipeline, with the names looked up in one go
// (a $lookup for each of thousands of topics took seconds).
const countPickableQuestions = async (instituteId) => {
  const mongoose = require('mongoose');
  const rows = await QuestionBank.aggregate([
    ...pickableQuestionsPipeline({ instituteId, examIds: await instituteExamIds(instituteId), countOnly: true }),
    { $group: { _id: { subject: '$subject', chapter: '$chapter', topic: '$topic', difficulty: '$difficulty' }, count: { $sum: 1 } } },
  ]).allowDiskUse(true);
  const load = async (collection, ids) => {
    const docs = await mongoose.connection.db.collection(collection)
      .find({ _id: { $in: ids } }, { projection: { name: 1, class: 1, className: 1, isUnpublished: 1 } }).toArray();
    return new Map(docs.map((d) => [String(d._id), d]));
  };
  const [subjects, chapters, topics] = await Promise.all([
    load('questioncategories', rows.map((r) => r._id.subject)),
    load('questionchapters', rows.map((r) => r._id.chapter)),
    load('questiontopics', rows.map((r) => r._id.topic)),
  ]);
  const classes = await load('questionclasses', [...subjects.values()].map((s) => s.class).filter(Boolean));
  const one = (map, id) => [map.get(String(id))].filter(Boolean);
  return rows.map((r) => {
    const subjectDoc = one(subjects, r._id.subject);
    return { ...r, subjectDoc, subjectClassDoc: one(classes, subjectDoc[0]?.class), chapterDoc: one(chapters, r._id.chapter), topicDoc: one(topics, r._id.topic) };
  });
};

exports.getHierarchy = async (req, res) => {
  try {
    const matchStage = { bankType: { $nin: ['FULL_PAPER', 'PART_PAPER'] } };
    if (req.user.instituteId) {
      matchStage.institute = new (require('mongoose').Types.ObjectId)(req.user.instituteId);
    }
    
    const pipeline = [
      { $match: matchStage },
      { $unwind: "$questions" },
      { $group: {
          _id: {
            subject: "$questions.subject",
            chapter: "$questions.chapter",
            topic: "$questions.topic",
            difficulty: "$questions.difficulty"
          },
          count: { $sum: 1 }
      }},
      {
        $lookup: { from: "questioncategories", localField: "_id.subject", foreignField: "_id", as: "subjectDoc" }
      },
      {
        $lookup: { from: "questionclasses", localField: "subjectDoc.class", foreignField: "_id", as: "subjectClassDoc" }
      },
      {
        $lookup: { from: "questionchapters", localField: "_id.chapter", foreignField: "_id", as: "chapterDoc" }
      },
      {
        $lookup: { from: "questiontopics", localField: "_id.topic", foreignField: "_id", as: "topicDoc" }
      }
    ];

    // The exam pages also offer questions that were only uploaded into exams.
    const withExams = wantsExamQuestions(req);
    const results = withExams
      ? await countPickableQuestions(req.user.instituteId)
      : await QuestionBank.aggregate(pipeline);

    // Transform into a nested tree structure
    const tree = {};

    results.forEach(item => {
      const subject = item.subjectDoc[0];
      const chapter = item.chapterDoc[0];
      const topic = item.topicDoc[0];

      if (!subject || !chapter || !topic) return;

      const sId = subject._id.toString();
      const cId = chapter._id.toString();
      const tId = topic._id.toString();
      const difficulty = item._id.difficulty || 'Medium';

      const cls = item.subjectClassDoc && item.subjectClassDoc[0];
      const classId = cls ? cls._id.toString() : (subject.class ? subject.class.toString() : null);
      const className = cls ? cls.name : (subject.className || '');

      if (!tree[sId]) {
        tree[sId] = { 
          _id: sId, 
          name: subject.name, 
          class: classId,
          className: className,
          count: 0, 
          isUnpublished: subject.isUnpublished || false, 
          difficulties: { Easy: 0, Medium: 0, Hard: 0 }, 
          chapters: {} 
        };
      }
      tree[sId].count += item.count;
      if (tree[sId].difficulties[difficulty] !== undefined) tree[sId].difficulties[difficulty] += item.count;

      if (!tree[sId].chapters[cId]) {
        tree[sId].chapters[cId] = { _id: cId, name: chapter.name, count: 0, isUnpublished: chapter.isUnpublished || false, difficulties: { Easy: 0, Medium: 0, Hard: 0 }, topics: {} };
      }
      tree[sId].chapters[cId].count += item.count;
      if (tree[sId].chapters[cId].difficulties[difficulty] !== undefined) tree[sId].chapters[cId].difficulties[difficulty] += item.count;

      if (!tree[sId].chapters[cId].topics[tId]) {
        tree[sId].chapters[cId].topics[tId] = {
          _id: tId,
          name: topic.name,
          count: 0,
          isUnpublished: topic.isUnpublished || false,
          difficulties: { Easy: 0, Medium: 0, Hard: 0 }
        };
      }
      
      tree[sId].chapters[cId].topics[tId].count += item.count;
      if (tree[sId].chapters[cId].topics[tId].difficulties[difficulty] !== undefined) {
        tree[sId].chapters[cId].topics[tId].difficulties[difficulty] += item.count;
      }
    });

    // Convert object maps back to arrays
    let finalTree = Object.values(tree).map(s => ({
      ...s,
      chapters: Object.values(s.chapters).map(c => ({
        ...c,
        topics: Object.values(c.topics)
      }))
    }));

    if (req.user.role === 'student') {
      finalTree = finalTree
        .filter(s => !s.isUnpublished)
        .map(s => ({
          ...s,
          chapters: s.chapters
            .filter(c => !c.isUnpublished)
            .map(c => ({
              ...c,
              topics: c.topics.filter(t => !t.isUnpublished)
            }))
        }));
    }

    res.status(200).json({ success: true, data: finalTree });
  } catch (error) {
    console.error("ERROR IN getHierarchy:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getQuestionsByHierarchy = async (req, res) => {
  try {
    const { subject, chapter, topic, topics, subjectName, topicName, difficulty, search, random, limit } = req.query;
    const escapeRegex = (str) => String(str).replace(/[/\-\\^$*+?.()|[\]{}]/g, '\\$&');
    
    if (wantsExamQuestions(req)) {
      const { examId } = req.query;
      const isId = (v) => require('mongoose').Types.ObjectId.isValid(String(v));
      if (![subject, chapter, topic].every((v) => v && isId(v))) {
        return res.status(400).json({ success: false, message: 'Please choose a subject, chapter and topic.' });
      }
      const data = await QuestionBank.aggregate(pickableQuestionsPipeline({
        instituteId: req.user.instituteId,
        examIds: await instituteExamIds(req.user.instituteId),
        match: { subject, chapter, topic },
        currentExamId: isId(examId) ? examId : null,
      })).allowDiskUse(true);
      return res.status(200).json({ success: true, data });
    }

    // Using aggregation to filter within QuestionBank documents
    const matchStage = {};
    if (req.user.instituteId) {
      matchStage.institute = new (require('mongoose').Types.ObjectId)(req.user.instituteId);
    }
    const filterStage = {};
    if (subject) filterStage['questions.subject'] = new (require('mongoose').Types.ObjectId)(subject);
    if (chapter) filterStage['questions.chapter'] = new (require('mongoose').Types.ObjectId)(chapter);
    if (topic) filterStage['questions.topic'] = new (require('mongoose').Types.ObjectId)(topic);

    // Topic filtering with case-insensitive regex
    const allTopics = [];
    if (topics) {
      const list = Array.isArray(topics) ? topics : String(topics).split(',').map(t => t.trim()).filter(Boolean);
      allTopics.push(...list);
    }
    if (topicName && !allTopics.includes(topicName)) {
      allTopics.push(topicName);
    }

    if (allTopics.length > 0) {
      const topicRegexList = allTopics.map(t => new RegExp(`^${escapeRegex(t)}$`, 'i'));
      filterStage['questions.topicName'] = { $in: topicRegexList };
    } else if (subjectName && subjectName !== 'General' && subjectName !== 'ALL' && subjectName !== 'test') {
      filterStage['questions.subjectName'] = { $regex: new RegExp(escapeRegex(subjectName), 'i') };
    }

    if (search) {
      filterStage['questions.questionText'] = { $regex: search, $options: 'i' };
    }

    const pipeline = [
      { $match: matchStage },
      { $unwind: "$questions" },
      { $match: { "questions.isUnpublished": { $ne: true } } }
    ];

    if (Object.keys(filterStage).length > 0) {
      pipeline.push({ $match: filterStage });
    }

    if (difficulty) {
      const diffPipeline = [
        ...pipeline,
        { $match: { "questions.difficulty": difficulty } }
      ];
      if (random === 'true') {
        diffPipeline.push({ $sample: { size: parseInt(limit) || 10 } });
      } else if (limit) {
        diffPipeline.push({ $limit: parseInt(limit) });
      }
      diffPipeline.push({ $addFields: { "questions.bankId": "$_id" } });
      diffPipeline.push({ $replaceRoot: { newRoot: "$questions" } });

      let diffQuestions = await QuestionBank.aggregate(diffPipeline);
      if (diffQuestions && diffQuestions.length > 0) {
        return res.status(200).json({ success: true, data: diffQuestions });
      }
    }

    if (random === 'true') {
      pipeline.push({ $sample: { size: parseInt(limit) || 10 } });
    } else if (limit) {
      pipeline.push({ $limit: parseInt(limit) });
    }

    pipeline.push({ 
      $addFields: {
        "questions.bankId": "$_id"
      }
    });

    pipeline.push({ $replaceRoot: { newRoot: "$questions" } });

    let questions = await QuestionBank.aggregate(pipeline);

    // If 0 questions found and topics were filtered, fallback to any available questions in the bank
    if ((!questions || questions.length === 0) && allTopics.length > 0) {
      const fallbackPipeline = [
        { $match: matchStage },
        { $unwind: "$questions" },
        { $match: { "questions.isUnpublished": { $ne: true } } },
        { $sample: { size: parseInt(limit) || 20 } },
        { $addFields: { "questions.bankId": "$_id" } },
        { $replaceRoot: { newRoot: "$questions" } }
      ];
      questions = await QuestionBank.aggregate(fallbackPipeline);
    }

    res.status(200).json({ success: true, data: questions });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getQuestionBanks = async (req, res) => {
  try {
    const { type, classId } = req.query;
    const filter = { institute: req.user.instituteId };
    if (type) {
      filter.bankType = type;
    }
    if (classId) {
      if (classId === 'general') {
        filter.$or = [{ class: { $exists: false } }, { class: null }];
      } else {
        filter.class = classId;
      }
    }
    
    const questionBanks = await QuestionBank.find(filter)
      .populate('class', 'name')
      .sort('-createdAt')
      .select('-questions'); // Exclude questions for list view to save bandwidth
    
    res.status(200).json({ success: true, data: questionBanks });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getQuestionBankById = async (req, res) => {
  try {
    const questionBank = await QuestionBank.findOne({ 
      _id: req.params.id, 
      institute: req.user.instituteId 
    });
    
    if (!questionBank) {
      return res.status(404).json({ success: false, message: 'Question Bank not found' });
    }
    
    res.status(200).json({ success: true, data: questionBank });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createQuestionBank = async (req, res) => {
  try {
    const { title, description, questions, bankType, classId, className } = req.body;
    
    // Calculate total questions and marks
    const totalQuestions = questions ? questions.length : 0;
    const totalMarks = questions ? questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0) : 0;

    let resolvedClassName = className;
    if (classId && !resolvedClassName && classId !== 'general') {
      const cls = await QuestionClass.findById(classId);
      if (cls) resolvedClassName = cls.name;
    }
    
    const qb = new QuestionBank({
      title,
      description,
      bankType,
      class: (classId && classId !== 'general') ? classId : undefined,
      className: (classId && classId !== 'general') ? resolvedClassName : undefined,
      institute: req.user.instituteId,
      createdBy: req.user.userId,
      questions: questions || [],
      totalQuestions,
      totalMarks
    });
    
    await qb.save();
    res.status(201).json({ success: true, data: qb, message: 'Question Bank created successfully', questionCheck: checkQuestions(qb.questions) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.renameQuestionBank = async (req, res) => {
  try {
    const { id } = req.params;
    const { title } = req.body;
    if (!title) return res.status(400).json({ success: false, message: 'Title is required' });

    const qb = await QuestionBank.findOneAndUpdate(
      { _id: id, institute: req.user.instituteId },
      { title },
      { new: true }
    );
    if (!qb) return res.status(404).json({ success: false, message: 'Question Bank not found' });

    res.status(200).json({ success: true, data: qb, message: 'Question Bank renamed successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateQuestionBank = async (req, res) => {
  try {
    const { title, description, questions, bankType, classId, className } = req.body;
    
    const qb = await QuestionBank.findOne({ _id: req.params.id, institute: req.user.instituteId });
    if (!qb) return res.status(404).json({ success: false, message: 'Question Bank not found' });
    
    if (title) qb.title = title;
    if (description !== undefined) qb.description = description;
    if (bankType !== undefined) qb.bankType = bankType;
    if (classId !== undefined) {
      qb.class = (classId && classId !== 'general') ? classId : undefined;
      qb.className = (classId && classId !== 'general') ? className : undefined;
    }
    
    if (questions) {
      qb.questions = questions;
      qb.totalQuestions = questions.length;
      qb.totalMarks = questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0);
    }
    
    await qb.save();
    res.status(200).json({ success: true, data: qb, message: 'Question Bank updated successfully', questionCheck: checkQuestions(qb.questions) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteQuestionBank = async (req, res) => {
  try {
    const qb = await QuestionBank.findOneAndDelete({ _id: req.params.id, institute: req.user.instituteId });
    if (!qb) return res.status(404).json({ success: false, message: 'Question Bank not found' });
    
    res.status(200).json({ success: true, message: 'Question Bank deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateSingleQuestion = async (req, res) => {
  try {
    const { bankId, questionId } = req.params;
    const qb = await QuestionBank.findOne({ _id: bankId, institute: req.user.instituteId });
    if (!qb) return res.status(404).json({ success: false, message: 'Question Bank not found' });
    
    const qIndex = qb.questions.findIndex(q => q._id.toString() === questionId);
    if (qIndex === -1) return res.status(404).json({ success: false, message: 'Question not found' });
    
    qb.questions[qIndex] = { ...qb.questions[qIndex].toObject(), ...req.body };
    qb.totalMarks = qb.questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0);
    
    await qb.save();
    res.status(200).json({ success: true, message: 'Question updated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteSingleQuestion = async (req, res) => {
  try {
    const { bankId, questionId } = req.params;
    const qb = await QuestionBank.findOne({ _id: bankId, institute: req.user.instituteId });
    if (!qb) return res.status(404).json({ success: false, message: 'Question Bank not found' });
    
    qb.questions = qb.questions.filter(q => q._id.toString() !== questionId);
    qb.totalQuestions = qb.questions.length;
    qb.totalMarks = qb.questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0);
    
    await qb.save();
    res.status(200).json({ success: true, message: 'Question deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
