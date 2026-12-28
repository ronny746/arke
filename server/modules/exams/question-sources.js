// Questions an admin can pick for a new exam: the subject-wise question banks
// plus every question already used in the institute's exams. Most Class 11/12
// questions were only ever uploaded into exams, so the banks alone look empty.
// The same question used in many exams is listed once.
const mongoose = require('mongoose');

const oid = (id) => new mongoose.Types.ObjectId(String(id));

/**
 * Pipeline to run on QuestionBank; gives one document per different question.
 * @param {object} p instituteId (required), examIds (the institute's exams),
 *   match ({ subject, chapter, topic } ids), currentExamId (its own copy of a
 *   question wins, so the page can see it is already added), countOnly (just
 *   subject, chapter, topic and difficulty: much faster for the whole list).
 */
const pickableQuestionsPipeline = ({ instituteId, examIds, match = {}, currentExamId = null, countOnly = false }) => {
  const only = { subject: { $ne: null }, chapter: { $ne: null }, topic: { $ne: null }, isUnpublished: { $ne: true } };
  for (const key of ['subject', 'chapter', 'topic']) if (match[key]) only[key] = oid(match[key]);
  return [
    { $match: { institute: oid(instituteId), bankType: { $nin: ['FULL_PAPER', 'PART_PAPER'] } } },
    { $unwind: '$questions' },
    { $replaceRoot: { newRoot: { $mergeObjects: ['$questions', { bankId: '$_id' }] } } },
    { $match: only },
    { $addFields: { rank: 1 } },
    { $unionWith: {
      coll: 'examquestions',
      pipeline: [
        { $match: { ...only, exam: { $in: examIds }, isDeleted: { $ne: true } } },
        { $addFields: { rank: currentExamId ? { $cond: [{ $eq: ['$exam', oid(currentExamId)] }, 0, 2] } : { $literal: 2 } } },
      ],
    } },
    ...(countOnly ? [] : [{ $sort: { rank: 1 } }]),
    // Same words are not enough: "Which of these is correct?" is many questions.
    { $group: {
      _id: { subject: '$subject', chapter: '$chapter', topic: '$topic', text: '$questionText', image: '$questionImageUrl', options: '$options.text', optionImages: '$options.imageUrl' },
      question: { $first: countOnly ? { subject: '$subject', chapter: '$chapter', topic: '$topic', difficulty: '$difficulty' } : '$$ROOT' },
    } },
    { $replaceRoot: { newRoot: '$question' } },
    // Belongs to the other exam, not to the question.
    ...(countOnly ? [] : [{ $unset: ['rank', 'exam', 'order', '__v', 'createdAt', 'updatedAt', 'isDeleted', 'deletedAt'] }]),
  ];
};

const instituteExamIds = (instituteId) => require('./exam.model').find({ institute: instituteId }).distinct('_id');

module.exports = { pickableQuestionsPipeline, instituteExamIds };
