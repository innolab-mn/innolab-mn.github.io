import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import * as logic from '../public/fast_read/shooter-logic.js';
import * as beginner from '../public/fast_read/shooter-beginner.js';
import * as audio from '../public/fast_read/shooter-audio.js';
import { pauseControlMarkup } from '../public/fast_read/play-controls.js';

const root = new URL('../public/fast_read/', import.meta.url);
const words = JSON.parse(await readFile(new URL('data/words.json', root), 'utf8'));
const source = (await readFile(new URL('shooter.js', root), 'utf8')).replace(/^import .*;\r?\n/gm, '').replace(/^export /gm, '');
const original = JSON.stringify(words);
for (const stage of beginner.BEGINNER_STAGES) {
  for (const random of [() => 0, () => .5, () => .999]) {
    const plan = beginner.createBeginnerPlan(words, stage.id, random);
    assert.equal(plan.length, 3);
    const eligible = words.filter(word => stage.wordIds.includes(word.id));
    const taught = new Set(eligible.flatMap(word => stage.firstOnly ? [logic.wordLetters(word.text)[0]] : logic.wordLetters(word.text)));
    for (const item of plan) {
      assert.ok(stage.wordIds.includes(item.word.id));
      assert.equal(item.steps.length, stage.firstOnly ? 1 : logic.wordLetters(item.word.text).length);
      assert.deepEqual(item.steps.map(step => step.exercise.index), stage.firstOnly ? [0] : logic.wordLetters(item.word.text).map((_, index) => index));
      for (const step of item.steps) {
        assert.equal(step.targets.length, stage.targets);
        assert.equal(new Set(step.targets).size, stage.targets);
        assert.equal(step.targets.filter(letter => letter === step.exercise.answer).length, 1);
        assert.ok(step.targets.every(letter => taught.has(letter)), 'Only letters from the lesson appear');
        assert.ok(step.targets.every(letter => !'ьъщыфкйёю'.includes(letter)), 'Advanced letters stay out of beginner choices');
      }
    }
  }
}
assert.equal(JSON.stringify(words), original);
assert.equal(beginner.beginnerStageOpen('meet'), true);
assert.equal(beginner.beginnerStageOpen('choose'), false);
assert.equal(beginner.beginnerStageOpen('choose', {meet:79}), false);
assert.equal(beginner.beginnerStageOpen('choose', {meet:80}), true);
assert.equal(beginner.beginnerStageOpen('remember', {fill:100}), false, 'All preceding stages must be mastered');
assert.equal(beginner.recommendedBeginnerStage(), 'meet');
assert.equal(beginner.recommendedBeginnerStage({meet:100,choose:90}), 'follow');
const allBest = Object.fromEntries(beginner.BEGINNER_STAGES.map(stage => [stage.id, 100]));
assert.equal(beginner.recommendedBeginnerStage(allBest), 'remember');
assert.throws(() => beginner.createBeginnerPlan([], 'meet'));

function fixture(state = {}) {
  const nodes = new Map(), played = [];
  let saved = state;
  function node() {
    const classes = new Set();
    return {disabled:false,hidden:false,dataset:{},style:{},textContent:'',
      classList:{add:value=>classes.add(value),remove:value=>classes.delete(value),contains:value=>classes.has(value),toggle(){}},
      setAttribute(){},focus(){}};
  }
  const main = node();
  Object.defineProperty(main, 'innerHTML', {
    get(){return this.html;},
    set(html){
      this.html = html; nodes.clear();
      main.letters = [...html.matchAll(/<button[^>]*data-shoot-letter="([^"]+)"/g)].map(match => ({...node(),dataset:{shootLetter:match[1]}}));
      main.stages = [...html.matchAll(/<button[^>]*data-beginner-stage="([^"]+)"[^>]*>/g)].map(match => ({...node(),disabled:match[0].includes('disabled'),dataset:{beginnerStage:match[1]}}));
    },
  });
  main.querySelector = selector => {
    if (!nodes.has(selector)) nodes.set(selector, node());
    return nodes.get(selector);
  };
  main.querySelectorAll = selector => {
    if (selector === '[data-beginner-stage]') return main.stages;
    if (selector === '.was-wrong') return main.letters.filter(button => button.classList.contains('was-wrong'));
    return main.letters;
  };
  const context = vm.createContext({
    ...logic,...beginner,...audio,pauseControlMarkup,
    profileStorage:{getItem:()=>JSON.stringify(saved),setItem:(_,value)=>{saved=JSON.parse(value);},removeItem:()=>{saved=null;}},
    playLearningAudio(paths,enabled){if(enabled)played.push(paths);return true;},
    stopLearningAudio(){},actionVerbClip(){},actionSentenceClip(){},actionTokenClip(){},
    drawRay(){},initShotStage(){},clearShotEffects(){},shotLauncherMarkup:()=>'',AbortController,
    document:{addEventListener(){},activeElement:null},window:{scrollTo(){}},
    mainFixture:main,wordsFixture:words,
    hooksFixture:{main,actions:[],toast(){},isSoundOn:()=>true},
  });
  vm.runInContext(source, context);
  const run = code => vm.runInContext(code, context);
  run('renderShooter(wordsFixture,hooksFixture)');
  const choose = correct => {
    const answer = run('round.exercise.answer');
    const button = main.letters.find(item => (item.dataset.shootLetter === answer) === correct && !item.disabled);
    assert.ok(button, 'The requested target exists');
    button.onclick();
    return button;
  };
  const next = () => main.querySelector('#shoot-next').onclick();
  const complete = () => {
    let safety = 30;
    while (!run('round.finished')) {
      assert.ok(safety-- > 0, 'A short round always completes');
      choose(true);next();
    }
  };
  return {run,main,played,choose,next,complete,saved:()=>saved};
}

const fresh = fixture({learned:['dad'],rounds:4,best:2});
assert.equal(fresh.run('gameMode'), 'guided');
assert.equal(fresh.run('beginnerStage'), 'meet', 'Legacy saves start with the easiest lesson');
assert.equal(fresh.main.stages.filter(button => !button.disabled).length, 1);
fresh.main.querySelector('#shoot-beginner-start').onclick();
assert.equal(fresh.main.letters.length, 1);
assert.ok(fresh.main.html.includes('is-still'));
assert.ok(!fresh.main.querySelector('.shoot-slots').innerHTML.includes('★'), 'First lesson shows the whole word');
assert.ok(fresh.main.querySelector('.shoot-reference').innerHTML.includes('shoot-model-letter'));
assert.match(fresh.played.at(-1)[0], /shooter-feedback\/u/);
assert.equal(fresh.played.at(-1)[1], 'assets/shooter-feedback/letter.mp3');
assert.equal(fresh.played.at(-1).length, 3, 'Prompt says the letter, үсэг and word');
fresh.choose(true);
assert.deepEqual(Array.from(fresh.run('saved.learned')), ['dad'], 'Finding just the first letter cannot count as building a word');
const firstIndex = fresh.run('round.index');fresh.next();
assert.equal(fresh.run('round.index'), firstIndex + 1, 'One-letter lessons advance after one shot per picture');
fresh.complete();
assert.equal(fresh.saved().beginnerBest.meet, 100);
fresh.main.querySelector('#shoot-next-stage').onclick();
assert.equal(fresh.run('round.guide.id'), 'choose');
assert.equal(fresh.main.letters.length, 2);
const wrong = fresh.choose(false);
assert.equal(wrong.disabled, true);
assert.equal(fresh.run('round.solved'), false);
assert.ok(fresh.main.querySelector('.shoot-reference').innerHTML.includes('shoot-model-letter'), 'A mistake keeps the answer model visible');
assert.equal(fresh.played.at(-1)[0], audio.answerFeedbackClip(false));
fresh.run('setPaused(true)');assert.ok(fresh.main.letters.every(button=>button.disabled));
fresh.run('setPaused(false)');assert.equal(wrong.disabled, true, 'Resume cannot revive a rejected target');
fresh.choose(true);fresh.next();fresh.complete();
assert.equal(fresh.saved().beginnerBest.choose, 67);
assert.ok(!fresh.main.html.includes('id="shoot-next-stage"'), 'A low score offers repetition instead of a harder lesson');
assert.equal(fresh.run('beginnerStageOpen("follow",saved.beginnerBest)'), false);
assert.deepEqual(Array.from(fresh.run('saved.learned')), ['dad'], 'Introductory rounds retain old learned words without awarding new ones');

const experienced = fixture({beginnerBest:allBest,learned:[],rounds:0,best:0});
experienced.run('startBeginner("follow")');
assert.equal(experienced.run('round.exercise.index'), 0);
experienced.choose(true);experienced.next();
assert.equal(experienced.run('round.exercise.index'), 1, 'Letters are requested from the beginning of the word');
experienced.run('startBeginner("remember")');
assert.equal(experienced.main.querySelector('.shoot-reference').innerHTML.trim(), '', 'Final stage removes the reference');
assert.equal(experienced.played.at(-1).length, 1, 'Final stage initially reads only the word');
experienced.main.querySelector('#shoot-help').onclick();
experienced.main.querySelector('#shoot-help').onclick();
assert.equal(experienced.run('round.mistakes'), 1, 'Repeated help counts as one assisted question');
assert.ok(experienced.main.querySelector('.shoot-reference').innerHTML.includes('shoot-model-letter'));
experienced.choose(false);
assert.equal(experienced.run('round.mistakes'), 1, 'A mistake after help cannot penalize the same question again');
experienced.choose(true);experienced.next();
assert.equal(experienced.main.querySelector('.shoot-reference').innerHTML.trim(), '', 'Help does not leak into the next question');
experienced.run('resetShooter()');
assert.equal(experienced.run('beginnerStage'), 'meet');
assert.equal(experienced.saved(), null);

// Profile reload keeps the lesson score while the old scoring fields stay valid.
const reload = fixture(fresh.saved());
assert.equal(reload.run('beginnerStage'), 'choose');
assert.equal(reload.run('saved.rounds'), 6);
console.log('Beginner shooter: five stages, 1/2/3 stationary targets, teaching audio, word order, help, retries, pause, mastery, legacy saves and reload verified.');
