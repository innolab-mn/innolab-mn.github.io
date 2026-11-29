import { shuffled } from './randomize.js';
import { missingLetterExercise, wordLetters } from './shooter-logic.js';

export const BEGINNER_STAGES = Object.freeze([
  { id: 'meet', title: 'Үсэгтэй танилцъя', description: 'Томоор харагдсан үсгийг ганц бай дээр харвана.', targets: 1, firstOnly: true, showLetter: true, showWord: true, wordIds: ['dad', 'mom', 'sun'] },
  { id: 'choose', title: 'Хоёроос ижил үсгээ олъё', description: 'Загвар үсгийг хараад хоёр байгаас ижил үсгийг олно.', targets: 2, firstOnly: true, showLetter: true, showWord: true, wordIds: ['dad', 'mom', 'sun'] },
  { id: 'follow', title: 'Үсгүүдийг дарааллаар олъё', description: 'Үгийн үсгүүдийг эхнээс нь дараалан харвана. Загвар үсэг тусална.', targets: 2, firstOnly: false, showLetter: true, showWord: true, wordIds: ['dad', 'mom', 'sun'] },
  { id: 'fill', title: 'Нэг үсгийг нөхөе', description: 'Бүтэн үгийг хараад дутуу үсгийг гурван байгаас олно.', targets: 3, firstOnly: false, showLetter: false, showWord: true, wordIds: ['dad', 'mom', 'sun', 'book', 'milk'] },
  { id: 'remember', title: 'Өөрөө үгээ бүтээе', description: 'Зураг, дуугаар үгээ санаад үсгийг нь олно. Тусламж авч болно.', targets: 3, firstOnly: false, showLetter: false, showWord: false, wordIds: ['dad', 'mom', 'sun', 'book', 'milk', 'boy', 'cat'] },
]);

export function beginnerStageOpen(id, best = {}) {
  const index = BEGINNER_STAGES.findIndex(stage => stage.id === id);
  return index >= 0 && BEGINNER_STAGES.slice(0, index).every(stage => Number(best[stage.id]) >= 80);
}

export function recommendedBeginnerStage(best = {}) {
  return BEGINNER_STAGES.find(stage => !(Number(best[stage.id]) >= 80))?.id ?? BEGINNER_STAGES.at(-1).id;
}

export function createBeginnerPlan(words, stageId, random = Math.random) {
  const stage = BEGINNER_STAGES.find(item => item.id === stageId);
  if (!stage) throw new Error('Unknown beginner stage');
  const eligible = stage.wordIds.map(id => words.find(word => word.id === id));
  if (eligible.some(word => !word)) throw new Error('Beginner vocabulary is incomplete');
  const letterPool = [...new Set(eligible.flatMap(word => stage.firstOnly ? [wordLetters(word.text)[0]] : wordLetters(word.text)))];
  return shuffled(eligible, random).slice(0, 3).map(word => ({
    word,
    steps: (stage.firstOnly ? [0] : wordLetters(word.text).map((_, index) => index)).map(index => {
      const exercise = missingLetterExercise(word.text, index);
      // Only letters from this lesson can appear as alternatives.
      const alternatives = shuffled(letterPool.filter(letter => letter !== exercise.answer), random);
      return { exercise, targets: shuffled([exercise.answer, ...alternatives.slice(0, stage.targets - 1)], random) };
    }),
  }));
}

export function beginnerRoundScore(plan, mistakes) {
  const total = plan.reduce((sum, item) => sum + item.steps.length, 0);
  return total ? Math.round((total - mistakes) / total * 100) : 0;
}
