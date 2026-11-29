import { profileStorage } from './profiles-store.js';
import { beginnerWordIds, wordLetters, missingLetterIsCorrect, shooterStars, createShooterPlan, createSentenceShooterPlan, SHOOTER_RANKS, shooterRank } from './shooter-logic.js';
import { answerFeedbackClip, letterClip, shooterFeedbackClips, shooterWrongClips, shooterWordClip } from './shooter-audio.js';
import { BEGINNER_STAGES, beginnerStageOpen, recommendedBeginnerStage, createBeginnerPlan, beginnerRoundScore } from './shooter-beginner.js';
import { actionVerbClip, actionSentenceClip, actionTokenClip, playLearningAudio, stopLearningAudio } from './learning-audio.js';
import { pauseControlMarkup } from './play-controls.js';
import { drawRay, initShotStage, clearShotEffects, shotLauncherMarkup } from './shot-ray.js';

const KEY = 'fast-read-shooter-v1';
let saved = { learned: [], rounds: 0, best: 0, beginnerBest: {} };
try {
  const value = JSON.parse(profileStorage.getItem(KEY));
  if (Array.isArray(value?.learned)) saved.learned = [...new Set(value.learned.filter(id => typeof id === 'string'))];
  if (Number.isInteger(value?.rounds) && value.rounds >= 0) saved.rounds = value.rounds;
  if ([1, 2, 3].includes(value?.best)) saved.best = value.best;
  for (const stage of BEGINNER_STAGES) {
    const score = value?.beginnerBest?.[stage.id];
    if (Number.isInteger(score) && score >= 0 && score <= 100) saved.beginnerBest[stage.id] = score;
  }
} catch { /* A new profile can play without storage. */ }
let main, hooks, words, baseWords, verbs, round, events, rewardDialog;
let moving = false, poolMode = 'starter', includeVerbs=false, gameMode='guided', sentenceLength='short';
let beginnerStage = recommendedBeginnerStage(saved.beginnerBest);
const $ = selector => main.querySelector(selector);

function save() {
  try { profileStorage.setItem(KEY, JSON.stringify(saved)); }
  catch { hooks.toast('Ахиц хадгалагдсангүй. Тоглоомоо үргэлжлүүлж болно.'); }
}
export function resetShooter() {
  stopWordAudio();
  round = null;
  saved = { learned: [], rounds: 0, best: 0, beginnerBest: {} };
  beginnerStage = BEGINNER_STAGES[0].id;
  try { profileStorage.removeItem(KEY); } catch { /* The profile can still reset in memory. */ }
}
export function leaveShooter() {
  events?.abort();
  stopWordAudio();
  if(rewardDialog?.open)rewardDialog.close();
  round = null;
}
function stopWordAudio(){ stopLearningAudio(); clearShotEffects(main?.querySelector('.shoot-stage')); }
function audioError(){
  if($('.shoot-audio-status'))$('.shoot-audio-status').textContent='Дуу тоглоогүй бол дахин сонсох товчийг дараарай.';
}
function playWord(){
  if(!round||round.paused)return;
  if(!hooks.isSoundOn()){
    if($('.shoot-audio-status'))$('.shoot-audio-status').textContent='Дууг тохиргооноос нээгээрэй.';
    return;
  }
  if($('.shoot-audio-status'))$('.shoot-audio-status').textContent='';
  const clips = [currentWord().actionId?actionVerbClip(currentWord().actionId):shooterWordClip(currentWord().id)];
  if (round.guide && (round.guide.showLetter || round.showHelp)) clips.unshift(letterClip(round.exercise.answer), 'assets/shooter-feedback/letter.mp3');
  if(!playLearningAudio(clips,true,audioError))audioError();
}
function playFeedback(){
  if(!round||round.paused||!round.solved)return;
  if(!hooks.isSoundOn()){
    if($('.shoot-audio-status'))$('.shoot-audio-status').textContent='Дууг тохиргооноос нээгээрэй.';
    return;
  }
  if($('.shoot-audio-status'))$('.shoot-audio-status').textContent='';
  const clips=round.guide?.firstOnly
    ? [answerFeedbackClip(true), letterClip(round.exercise.answer), 'assets/shooter-feedback/letter.mp3', shooterWordClip(currentWord().id)]
    : shooterFeedbackClips(round.exercise.answer,currentWord().id);
  if(currentWord().actionId)clips[3]=actionVerbClip(currentWord().actionId);
  if(!playLearningAudio(clips,true,audioError))audioError();
}
function playWrongFeedback(){
  if(!round||round.paused||round.solved||round.choice===null)return;
  if(!hooks.isSoundOn()){
    if($('.shoot-audio-status'))$('.shoot-audio-status').textContent='Дууг тохиргооноос нээгээрэй.';
    return;
  }
  if($('.shoot-audio-status'))$('.shoot-audio-status').textContent='';
  if(!playLearningAudio(shooterWrongClips(round.choice),true,audioError))audioError();
}
export function renderShooter(collection, callbacks) {
  leaveShooter();
  baseWords=collection;hooks=callbacks;main=callbacks.main;
  verbs=hooks.actions.map(action=>({id:`verb-${action.id}`,actionId:action.id,text:action.verb,image:action.image}));
  words=[...baseWords,...verbs];
  events = new AbortController();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && round && !round.finished) setPaused(true);
  }, { signal: events.signal });
  lobby();
}
function lobby() {
  stopWordAudio();
  round = null;
  const {count,rank}=shooterRank(saved.learned,words);
  const next=SHOOTER_RANKS[rank===null?0:rank+1];
  main.innerHTML = `<section class="shoot-intro"><div><span class="eyebrow">ОНИЛООД · ҮСГЭЭ СОНГООД · ҮГ БҮТЭЭЕ</span><h1>Үсгийн <em>одон харваа</em></h1><p>Зураг, үсгийг хараад хамт сонсъё.<br>Нэг үсгээс эхлээд бага багаар үг бүтээнэ.</p><div class="shoot-example" aria-label="А А В"><span>А</span><span>А</span><span>В</span><b>✦</b></div></div><div class="shoot-mascot" aria-hidden="true"><span>✧</span><b>а</b><i>✦</i></div></section>
    <div class="shoot-summary"><span><b>${count}</b> / ${words.length} бүтээсэн үг</span><span><b>${saved.rounds}</b> дуусгасан аялал</span><span><b>${saved.best ? '★'.repeat(saved.best) : '☆'}</b> шилдэг од</span></div><section class="shoot-rank" aria-label="Одон харвааны цол"><span class="shoot-rank-icon">${rank===null?'🏹':SHOOTER_RANKS[rank].icon}</span><div><small>ОДОН ХАРВААНЫ ЦОЛ · ${rank===null?'ЭХЭЛЦГЭЭЕ':`${rank+1} / 9`}</small><h2>${rank===null?'Эхний үгээ бүтээгээрэй':SHOOTER_RANKS[rank].name}</h2><p>${next?`Дараагийн цол: ${next.name} · ${next.min} өөр үг`:'Бүх цолыг хүртлээ!'}</p></div><details><summary>9 цолыг харах</summary><ol>${SHOOTER_RANKS.map(item=>`<li>${item.icon} ${item.name} · ${item.min} үг</li>`).join('')}</ol></details></section>
    <section class="shoot-setup" aria-labelledby="shoot-setup-title"><h2 id="shoot-setup-title">Харваагаа бэлдье</h2>${beginnerMenu()}<div class="shoot-options"><label>Тоглох горим <select id="shoot-mode"><option value="guided" ${gameMode==='guided'?'selected':''}>Анх үсэг сурч байна</option><option value="letters" ${gameMode==='letters'?'selected':''}>Дутуу үсгийн сорил</option><option value="sentences" ${gameMode==='sentences'?'selected':''}>Үг харваж өгүүлбэр бүтээе</option></select></label><label id="shoot-motion-setting"><input id="shoot-motion" type="checkbox" ${moving ? 'checked' : ''}> Бай хөвж хөдөлнө</label><label id="shoot-pool-setting">Үгийн багц <select id="shoot-pool" aria-label="Үгийн багц"><option value="starter" ${poolMode==='starter'?'selected':''}>Эхний 5 хялбар үг</option><option value="classic" ${poolMode==='classic'?'selected':''}>Эхний 20 үг</option><option value="extra" ${poolMode==='extra'?'selected':''}>Шинэ 20 үг</option><option value="all" ${poolMode==='all'?'selected':''}>Бүх ${baseWords.length} үг</option><option value="verbs" ${poolMode==='verbs'?'selected':''}>Зөвхөн үйл үг</option></select></label><label id="shoot-verbs-setting"><input id="shoot-verbs" type="checkbox" ${includeVerbs?'checked':''}> Үйл үгсийг нэмэх (${verbs.length})</label><label id="shoot-length-setting">Өгүүлбэрийн урт <select id="shoot-length"><option value="short" ${sentenceLength==='short'?'selected':''}>3 үгтэй</option><option value="long" ${sentenceLength==='long'?'selected':''}>4 үгтэй</option></select></label></div><button id="shoot-start" class="primary-button">Харваж эхлэх ✦</button></section>
    <aside class="lesson-guide shoot-guide"><strong>Яаж тоглох вэ?</strong><p>Эхний шатанд ганц үсгийг хараад харвана. Дараа нь хоёр үсгээс сонгож, үгийн үсгүүдийг эхнээс нь дараалан олно. Зөв үсгээ сонсож, тусламж авч болно. Шат бүрийг хүссэнээрээ давтаарай.</p></aside>`;
  $('#shoot-motion').onchange = event => { moving = event.target.checked; };
  const updateOptions = () => {
    const guided = gameMode === 'guided';
    const sentence = gameMode === 'sentences';
    $('#shoot-beginner-setting').hidden = !guided;
    $('#shoot-motion-setting').hidden = guided;
    $('#shoot-pool-setting').hidden = guided || sentence;
    $('#shoot-verbs-setting').hidden = guided || sentence || poolMode === 'verbs';
    $('#shoot-length-setting').hidden = !sentence;
    $('#shoot-start').hidden = guided;
  };
  main.querySelectorAll('[data-beginner-stage]').forEach(button => button.onclick = () => {
    if (!beginnerStageOpen(button.dataset.beginnerStage, saved.beginnerBest)) return;
    beginnerStage = button.dataset.beginnerStage;
    lobby();
  });
  $('#shoot-beginner-start').onclick = () => startBeginner(beginnerStage);
  $('#shoot-mode').onchange=event=>{gameMode=event.target.value;updateOptions();};
  $('#shoot-pool').onchange = event => { poolMode = event.target.value;updateOptions(); };
  $('#shoot-verbs').onchange=event=>{includeVerbs=event.target.checked;};
  $('#shoot-length').onchange=event=>{sentenceLength=event.target.value;};
  updateOptions();
  $('#shoot-start').onclick = () => {
    if (gameMode === 'guided') { startBeginner(beginnerStage); return; }
    if(gameMode==='sentences'){
      const plan=createSentenceShooterPlan(hooks.actions,sentenceLength);
      round={mode:'sentences',plan,index:0,step:0,choice:null,mistakes:0,solved:false,paused:false,finished:false,length:sentenceLength};
      drawSentence();window.scrollTo(0,0);return;
    }
    const pool = poolMode==='verbs'?[...verbs]:poolMode==='all'?[...baseWords]:poolMode==='extra'?baseWords.filter(word=>word.id.startsWith('extra-')):poolMode==='classic'?baseWords.filter(word=>!word.id.startsWith('extra-')):beginnerWordIds.map(id => baseWords.find(word => word.id === id)).filter(Boolean);
    if(includeVerbs&&poolMode!=='verbs')pool.push(...verbs);
    const plan=createShooterPlan(pool);
    round = { plan,pool:plan.map(item=>item.word), index: 0, letterStep:0, choice: null, mistakes: 0, solved: false, paused: false, finished: false };
    drawRound(); window.scrollTo(0, 0);
  };
}
function beginnerMenu() {
  const selected = BEGINNER_STAGES.find(stage => stage.id === beginnerStage);
  return `<div class="shoot-beginner-menu" id="shoot-beginner-setting">
    <p>Гурван танил зурагтай богино дасгал. 80% буюу түүнээс олон зөв хариулбал дараагийн шат нээгдэнэ.</p>
    <button type="button" class="primary-button" id="shoot-beginner-start">${selected.title} →</button>
    <details class="shoot-stage-picker"><summary>Шатаа сонгох</summary><div class="shoot-beginner-stages">${BEGINNER_STAGES.map((stage, index) => {
      const open = beginnerStageOpen(stage.id, saved.beginnerBest);
      return `<button type="button" data-beginner-stage="${stage.id}" aria-pressed="${beginnerStage === stage.id}" ${open ? '' : 'disabled'}>
        <strong>${index + 1}. ${stage.title}</strong><span>${stage.description}</span>
        <small>${open ? `${stage.targets} бай · ${saved.beginnerBest[stage.id] ?? 0}%` : 'Өмнөх шатаа давтаад нээгээрэй'}</small>
      </button>`;
    }).join('')}</div></details>
  </div>`;
}
function startBeginner(id) {
  if (!beginnerStageOpen(id, saved.beginnerBest)) return;
  const guide = BEGINNER_STAGES.find(stage => stage.id === id);
  const plan = createBeginnerPlan(baseWords, id);
  beginnerStage = id;
  round = { mode:'guided', guide, plan, pool:plan.map(item=>item.word), index:0, letterStep:0, choice:null, mistakes:0, solved:false, paused:false, finished:false };
  drawRound();
  window.scrollTo(0, 0);
}
function currentWord() { return round.pool[round.index]; }
function drawRound() {
  stopWordAudio();
  const word = currentWord();
  const length=round.plan[round.index].steps.length;
  const task=round.plan[round.index].steps[round.letterStep];
  round.exercise = task.exercise;
  const targets = task.targets;
  round.choice = null; round.solved = false; round.paused = false;
  round.retried = false; round.helped = false; round.showHelp = false;
  const promptTitle = round.guide?.showLetter ? 'Ижил үсгийг харваарай' : 'Дутуу үсгийг олъё';
  const promptNote = round.guide ? round.guide.description : 'Үгийн бүх үсгийг ээлжлэн харвана';
  main.innerHTML = `<section class="shoot-game${round.guide ? ' shoot-guided' : ''}"><header class="shoot-toolbar"><button class="kid-control kid-control-back" id="shoot-exit"><span class="kid-control-icon" aria-hidden="true">←</span><span>Буцах</span></button><span>Үг <b>${round.index + 1} / ${round.pool.length}</b></span><button class="kid-control kid-control-pause" id="shoot-pause">${pauseControlMarkup(false)}</button></header><div class="shoot-progress" aria-label="Аяллын ахиц"><span style="width:${round.index / round.pool.length * 100}%"></span></div>
    <div class="shoot-prompt"><img src="${word.image}" alt="Дутуу үсгийг нь олох зураг"><div><span class="eyebrow">${round.guide ? round.guide.title : `ҮСЭГ ${round.letterStep+1} / ${length} · НЭГ ҮСЭГ ДУТУУ`}</span><h1>${promptTitle}</h1><p>${promptNote}</p><button class="shoot-audio-button" type="button" id="shoot-audio">🔊 Сонсох</button><small class="shoot-audio-status" role="status"></small></div></div>
    <div class="shoot-reference" ${round.guide ? '' : 'hidden'}></div><div class="shoot-slots" role="group" aria-label="Дутуу үсэгтэй үг"></div>
    <div class="shoot-stage ${moving && !round.guide ? '' : 'is-still'}" style="--shoot-columns:${Math.min(targets.length, targets.length > 6 ? 4 : 3)}"><span class="shoot-sky-star star-one" aria-hidden="true">✦</span><span class="shoot-sky-star star-two" aria-hidden="true">✧</span><span class="shoot-sky-star star-three" aria-hidden="true">✦</span><div class="shoot-targets" aria-label="Харвах үсгүүд">${targets.map((letter, index) => `<button class="shoot-target tone-${index % 4}" data-shoot-letter="${letter}" style="--float-delay:${-index * 0.7}s;--float-duration:${4 + index % 3}s" aria-label="${round.guide ? letter.toLocaleUpperCase('mn') : letter} үсгийг харвах"><span>${round.guide ? letter.toLocaleUpperCase('mn') : letter}</span><small aria-hidden="true">✧</small></button>`).join('')}</div>${shotLauncherMarkup()}<div class="shoot-paused" hidden role="region" aria-label="Харваа түр зогссон"><div class="kid-pause-card"><span class="kid-pause-symbol" aria-hidden="true">Ⅱ</span><b>Харваа түр зогслоо</b><p>Бэлэн болмогц үргэлжлүүлээрэй.</p><div class="kid-pause-actions"><button id="shoot-resume" class="kid-control kid-control-resume">${pauseControlMarkup(true)}</button><button id="shoot-paused-exit" class="kid-control kid-control-back"><span class="kid-control-icon" aria-hidden="true">←</span><span>Буцах</span></button></div></div></div></div>
    <div class="shoot-feedback" role="status" aria-live="polite"></div><div class="shoot-controls">${round.guide ? '<button type="button" id="shoot-help" class="secondary-button">💡 Хамт олъё</button>' : ''}<button id="shoot-next" class="primary-button" hidden>${round.letterStep+1<length?'Дараагийн үсэг →':round.index + 1 === round.pool.length ? 'Амжилтаа харах ✦' : 'Дараагийн үг →'}</button></div><p class="shoot-keyboard">Үсэг бүр товчтой. Tab-аар сонгоод Enter эсвэл зайгаар харваж болно.</p></section>`;
  main.querySelectorAll('[data-shoot-letter]').forEach(button => button.onclick = () => shoot(button));
  initShotStage($('.shoot-stage'));
  if (round.guide) $('#shoot-help').onclick = () => showBeginnerHelp();
  $('#shoot-next').onclick = () => {
    if (!round.solved) return;
    if (++round.letterStep < length) { drawRound(); return; }
    round.letterStep=0;
    if (++round.index < round.pool.length) drawRound(); else finish();
  };
  $('#shoot-audio').onclick = playWord;
  $('#shoot-exit').onclick = lobby;
  $('#shoot-paused-exit').onclick = lobby;
  $('#shoot-resume').onclick = () => setPaused(false);
  $('#shoot-pause').onclick = () => setPaused(!round.paused);
  update();
  playWord();
}
function update() {
  const exercise = round.exercise;
  const display = letter => round.guide ? letter.toLocaleUpperCase('mn') : letter;
  if (round.guide) {
    const showLetter = round.guide.showLetter || round.showHelp;
    const showWord = !round.guide.firstOnly && (round.guide.showWord || round.showHelp || round.solved);
    $('.shoot-reference').innerHTML = `${showLetter ? `<div class="shoot-model-letter"><small>Энэ үсгийг олъё</small><strong>${display(exercise.answer)}</strong></div>` : ''}
      ${showWord ? `<div class="shoot-model-word" aria-label="Загвар үг: ${currentWord().text}">${exercise.letters.map((letter,index)=>`<span class="${index===exercise.index?'is-current':''}">${display(letter)}</span>`).join('')}</div>` : ''}`;
  }
  $('.shoot-slots').innerHTML = exercise.letters.map((letter, index) => {
    const gap = index === exercise.index;
    const show = round.solved || !gap || round.guide?.firstOnly;
    return `<span class="shoot-slot ${gap ? 'is-gap' : 'is-filled'} ${round.solved ? 'is-correct' : ''}">${show ? display(letter) : '<i aria-hidden="true">★</i>'}</span>`;
  }).join('');
  $('.shoot-slots').setAttribute('aria-label', round.guide?.firstOnly ? `Загвар үг: ${exercise.letters.join('')}` : round.solved ? `Зөв үг: ${exercise.letters.join('')}` : `Үсгүүд: ${exercise.letters.map((letter,index) => index === exercise.index ? 'дутуу үсэг' : letter).join(', ')}`);
  main.querySelectorAll('[data-shoot-letter]').forEach(button => { button.disabled = round.paused || round.solved || (round.guide && button.classList.contains('was-wrong')); });
  $('#shoot-next').hidden = !round.solved;
  $('#shoot-next').disabled = round.paused;
  $('#shoot-audio').disabled = round.paused;
  if (round.guide) $('#shoot-help').disabled = round.paused || round.solved;
  if (round.choice === null) $('.shoot-feedback').textContent = round.guide ? 'Үсгээ сонсоод, ижил үсэгт хүрээрэй.' : 'Одтой нүдэнд ямар үсэг орох вэ? Тэр үсгээ харваарай.';
}
function showBeginnerHelp(play = true) {
  if (!round?.guide || round.paused || round.solved) return;
  if (!round.guide.showLetter && !round.retried && !round.helped) round.mistakes++;
  round.helped = true;
  round.showHelp = true;
  update();
  $('.shoot-feedback').textContent = 'Хамт харъя. Том үсэгтэй ижил үсгийг олоорой.';
  if (play) playWord();
}
function shoot(button) {
  if (!round || round.paused || round.solved || button.disabled) return;
  round.choice = button.dataset.shootLetter;
  if (!round.guide) main.querySelectorAll('.was-wrong').forEach(target => target.classList.remove('was-wrong'));
  drawRay(button, $('.shoot-stage'), missingLetterIsCorrect(round.exercise, round.choice));
  check(button);
}
function check(button) {
  const correct = missingLetterIsCorrect(round.exercise, round.choice);
  if (correct) {
    round.solved = true;
    button.classList.add('was-correct');
    const before=shooterRank(saved.learned,words).rank;
    if(!round.guide?.firstOnly && round.letterStep+1===round.plan[round.index].steps.length) {
      saved.learned = [...new Set([...saved.learned, currentWord().id])]; save();
    }
    const after=shooterRank(saved.learned,words).rank;
    update();
    $('.shoot-feedback').className = 'shoot-feedback is-success';
    $('.shoot-feedback').textContent = round.guide?.firstOnly
      ? `✦ Зөв байна! ${round.choice.toLocaleUpperCase('mn')} үсэг · ${currentWord().text}`
      : `✦ Зөв! «${round.choice}» үсэг орж «${round.exercise.letters.join('')}» боллоо!`;
    $('.shoot-stage').classList.add('is-solved');
    $('.shoot-prompt img').alt = currentWord().text;
    $('#shoot-audio').textContent='🔊 Хариуг дахин сонсох';
    $('#shoot-audio').onclick=playFeedback;
    playFeedback();
    if(after!==null&&(before===null||after>before))celebrateShooter(after);
  } else {
    if (!round.guide || (!round.retried && !round.helped)) round.mistakes++;
    round.retried = true;
    button.classList.add('was-wrong');
    $('.shoot-feedback').className = 'shoot-feedback is-retry';
    if (round.guide) {
      showBeginnerHelp(false);
      button.disabled = true;
      $('.shoot-feedback').textContent = 'Дахин оролдъё. Томоор харуулсан үсгийг олоорой.';
    } else $('.shoot-feedback').textContent = `«${round.choice}» тохирохгүй байна. Дутуу үсгийг дахин онилоорой!`;
    $('#shoot-audio').textContent='🔊 Хариуг дахин сонсох';
    $('#shoot-audio').onclick=round.guide ? playWord : playWrongFeedback;
    if (round.guide) sentenceAudio([answerFeedbackClip(false),letterClip(round.exercise.answer),'assets/shooter-feedback/letter.mp3',shooterWordClip(currentWord().id)]);
    else playWrongFeedback();
  }
}
function sentenceAudio(paths,manual=false){
  if(!round||round.paused)return;
  if(!hooks.isSoundOn()){
    if(manual&&$('.shoot-audio-status'))$('.shoot-audio-status').textContent='Дууг тохиргооноос нээгээрэй.';
    return;
  }
  if($('.shoot-audio-status'))$('.shoot-audio-status').textContent='';
  if(!playLearningAudio(paths,true,audioError))audioError();
}
function drawSentence(){
  stopWordAudio();
  const item=round.plan[round.index],task=item.steps[round.step];
  round.choice=null;round.solved=false;round.paused=false;
  main.innerHTML=`<section class="shoot-game shoot-sentence-game"><header class="shoot-toolbar"><button class="kid-control kid-control-back" id="shoot-exit"><span class="kid-control-icon" aria-hidden="true">←</span><span>Буцах</span></button><span>Өгүүлбэр <b>${round.index+1} / ${round.plan.length}</b></span><button class="kid-control kid-control-pause" id="shoot-pause">${pauseControlMarkup(false)}</button></header><div class="shoot-progress" aria-label="Аяллын ахиц"><span style="width:${round.index/round.plan.length*100}%"></span></div>
  <div class="shoot-prompt"><img src="${item.action.image}" alt="Өгүүлбэр бүтээх зураг"><div><span class="eyebrow">ҮГ ${round.step+1} / ${item.steps.length} · ӨГҮҮЛБЭР БҮТЭЭЕ</span><h1>Дараагийн үгийг харвая</h1><p>Зургийг ажиглаад үгсийг дарааллаар харваарай.</p><button class="shoot-audio-button" id="shoot-audio" type="button">🔊 Өгүүлбэрийг сонсох</button><small class="shoot-audio-status" role="status"></small></div></div>
  <div class="shoot-slots shoot-sentence-slots" role="group" aria-label="Бүтээж байгаа өгүүлбэр"></div>
  <div class="shoot-stage ${moving?'':'is-still'}" style="--shoot-columns:3"><span class="shoot-sky-star star-one" aria-hidden="true">✦</span><span class="shoot-sky-star star-two" aria-hidden="true">✧</span><div class="shoot-targets shoot-word-targets" aria-label="Харвах үгс">${task.targets.map((word,index)=>`<button class="shoot-target shoot-word-target tone-${index%4}" data-shoot-word="${index}" style="--float-delay:${-index*.7}s;--float-duration:${4+index%3}s" aria-label="${word} гэдэг үгийг харвах"><span>${word}</span><small aria-hidden="true">✧</small></button>`).join('')}</div>${shotLauncherMarkup()}<div class="shoot-paused" hidden role="region" aria-label="Харваа түр зогссон"><div class="kid-pause-card"><span class="kid-pause-symbol" aria-hidden="true">Ⅱ</span><b>Харваа түр зогслоо</b><p>Бэлэн болмогц үргэлжлүүлээрэй.</p><div class="kid-pause-actions"><button id="shoot-resume" class="kid-control kid-control-resume">${pauseControlMarkup(true)}</button><button id="shoot-paused-exit" class="kid-control kid-control-back"><span class="kid-control-icon" aria-hidden="true">←</span><span>Буцах</span></button></div></div></div></div>
  <div class="shoot-feedback" role="status" aria-live="polite"></div><div class="shoot-controls"><button id="shoot-next" class="primary-button" hidden>${round.step+1<item.steps.length?'Дараагийн үг →':round.index+1===round.plan.length?'Амжилтаа харах ✦':'Дараагийн өгүүлбэр →'}</button></div><p class="shoot-keyboard">Tab-аар үг сонгоод Enter эсвэл зайгаар харваж болно.</p></section>`;
  main.querySelectorAll('[data-shoot-word]').forEach(button=>button.onclick=()=>shootSentenceWord(button));
  initShotStage($('.shoot-stage'));
  $('#shoot-audio').onclick=()=>sentenceAudio(actionSentenceClip(item.action.id,round.length),true);
  $('#shoot-exit').onclick=lobby;$('#shoot-paused-exit').onclick=lobby;
  $('#shoot-resume').onclick=()=>setPaused(false);$('#shoot-pause').onclick=()=>setPaused(!round.paused);
  $('#shoot-next').onclick=()=>{
    if(!round.solved)return;
    if(++round.step<item.steps.length){drawSentence();return;}
    round.step=0;
    if(++round.index<round.plan.length)drawSentence();else finishSentence();
  };
  updateSentence();
}
function updateSentence(){
  const item=round.plan[round.index];
  $('.shoot-slots').innerHTML=item.steps.map((step,index)=>{
    const revealed=index<round.step||(index===round.step&&round.solved);
    const current=index===round.step&&!round.solved;
    return `<span class="shoot-slot ${revealed?'is-filled is-correct':current?'is-gap':''}">${revealed?step.word:current?'✦':'...'}</span>`;
  }).join('');
  $('.shoot-slots').setAttribute('aria-label',`Өгүүлбэр: ${item.steps.map((step,index)=>index<round.step||(index===round.step&&round.solved)?step.word:'дутуу үг').join(' ')}`);
  main.querySelectorAll('[data-shoot-word]').forEach(button=>button.disabled=round.paused||round.solved);
  $('#shoot-next').hidden=!round.solved;$('#shoot-next').disabled=round.paused;$('#shoot-audio').disabled=round.paused;
  if(round.choice===null)$('.shoot-feedback').textContent='Одтой нүдэнд орох дараагийн үгийг харваарай.';
}
function shootSentenceWord(button){
  if(!round||round.paused||round.solved)return;
  const item=round.plan[round.index],task=item.steps[round.step];
  const choice=task.targets[Number(button.dataset.shootWord)];
  if(!choice)return;
  const correct=choice.normalize('NFC').toLocaleLowerCase('mn')===task.answer;
  round.choice=choice;main.querySelectorAll('.was-wrong').forEach(target=>target.classList.remove('was-wrong'));drawRay(button, $('.shoot-stage'), correct);
  if(correct){
    button.classList.add('was-correct');
    round.solved=true;updateSentence();$('.shoot-stage').classList.add('is-solved');
    const complete=round.step+1===item.steps.length;
    $('.shoot-feedback').className='shoot-feedback is-success';
    $('.shoot-feedback').textContent=complete?`✦ Өгүүлбэр бүтлээ! ${item.steps.map(step=>step.word).join(' ')}`:`✦ Зөв! «${choice}» гэдэг үг орлоо.`;
    sentenceAudio([answerFeedbackClip(true),complete?actionSentenceClip(item.action.id,round.length):actionTokenClip(choice)]);
  }else{
    round.mistakes++;button.classList.add('was-wrong');
    $('.shoot-feedback').className='shoot-feedback is-retry';
    $('.shoot-feedback').textContent=`«${choice}» энэ байрлалд тохирохгүй. Дахин оролдоорой!`;
    sentenceAudio([answerFeedbackClip(false),actionTokenClip(choice),'assets/shooter-feedback/mismatch.mp3?v=2']);
  }
}
function finishSentence(){
  stopWordAudio();round.finished=true;
  const stars=shooterStars(round.mistakes);saved.rounds++;saved.best=Math.max(saved.best,stars);save();
  main.innerHTML=`<section class="shoot-finish"><span class="eyebrow">ҮГИЙН ОДОН ХАРВАА</span><div class="shoot-finish-star" aria-hidden="true">✦</div><h1>${round.plan.length} өгүүлбэр бүтээлээ!</h1><div class="shoot-earned" aria-label="${stars} од">${'★'.repeat(stars)}${'☆'.repeat(3-stars)}</div><p>${round.mistakes?`${round.mistakes} удаа засаад, бүх өгүүлбэрээ бүтээлээ.`:'Бүх үгийг эхний харвалтаар зөв оллоо!'}</p><div class="shoot-word-recap">${round.plan.map(item=>`<span>${item.steps.map(step=>step.word).join(' ')}</span>`).join('')}</div><button id="shoot-again" class="primary-button">Дахин харвах ↻</button><a href="#home" class="secondary-button">Миний аялал</a></section>`;
  $('#shoot-again').onclick=lobby;window.scrollTo(0,0);
}
function setPaused(value) {
  if (!round || round.finished) return;
  const fromPanel=!value&&document.activeElement===$('#shoot-resume');
  round.paused = value;
  if(value)stopWordAudio();
  $('.shoot-stage').classList.toggle('is-paused', value);
  $('.shoot-paused').hidden = !value;
  $('#shoot-pause').innerHTML = pauseControlMarkup(value);
  $('#shoot-pause').classList.toggle('kid-control-resume',value);
  $('#shoot-pause').classList.toggle('kid-control-pause',!value);
  if(round.mode==='sentences')updateSentence();else update();
  if(fromPanel)$('#shoot-pause').focus({preventScroll:true});
}
function finish() {
  stopWordAudio();
  round.finished = true;
  const stars = shooterStars(round.mistakes);
  saved.rounds++; saved.best = Math.max(saved.best, stars); save();
  if (round.guide) { finishBeginner(stars); return; }
  main.innerHTML = `<section class="shoot-finish"><span class="eyebrow">ҮСГИЙН ОДОН ХАРВАА</span><div class="shoot-finish-star" aria-hidden="true">✦</div><h1>${round.pool.length} үгээ бүтээлээ!</h1><div class="shoot-earned" aria-label="${stars} од">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div><p>Дутуу үсгүүдийг зөв олж чадлаа.<br>${round.mistakes ? `${round.mistakes} удаа засаад, бүх үгээ гүйцээлээ.` : 'Бүх дутуу үсгийг эхний харвалтаар зөв оллоо!'}</p><div class="shoot-word-recap">${round.pool.map(word => `<span>${word.text.toLocaleLowerCase('mn')}</span>`).join('')}</div><button id="shoot-again" class="primary-button">Дахин харвах ↻</button><a href="#home" class="secondary-button">Миний аялал</a></section>`;
  $('#shoot-again').onclick = lobby;
  window.scrollTo(0, 0);
}
function finishBeginner(stars) {
  const stage = round.guide;
  const percent = beginnerRoundScore(round.plan, round.mistakes);
  saved.beginnerBest[stage.id] = Math.max(saved.beginnerBest[stage.id] || 0, percent);
  save();
  const next = BEGINNER_STAGES[BEGINNER_STAGES.indexOf(stage) + 1];
  const nextOpen = next && beginnerStageOpen(next.id, saved.beginnerBest);
  main.innerHTML = `<section class="shoot-finish">
    <div class="shoot-finish-star" aria-hidden="true">✦</div>
    <h1>Чи хичээллээд дууслаа!</h1><h2>${stage.title}</h2>
    <div class="shoot-earned" aria-label="${stars} од">${'★'.repeat(stars)}${'☆'.repeat(3-stars)}</div>
    <p>${percent}% · Эхний оролдлогоор, тусламжгүй зөв олсон үсэг<br>
    ${nextOpen ? 'Дараагийн шат нээгдлээ!' : next ? 'Ижил шатаа дахин тоглож болно. 80% зөв бол дараагийн шат нээгдэнэ.' : 'Бүх шатаар хичээллэлээ. Танил үсгүүдээ хүссэн үедээ давтаарай.'}</p>
    <button type="button" id="shoot-repeat-stage" class="primary-button">Дахин тоглох ↻</button>
    ${nextOpen ? '<button type="button" id="shoot-next-stage" class="primary-button">Дараагийн шат →</button>' : ''}
    <button type="button" id="shoot-again" class="secondary-button">Шатаа сонгох</button>
  </section>`;
  $('#shoot-repeat-stage').onclick = () => startBeginner(stage.id);
  if (nextOpen) $('#shoot-next-stage').onclick = () => startBeginner(next.id);
  $('#shoot-again').onclick = lobby;
  window.scrollTo(0, 0);
}
function celebrateShooter(index){
  const rank=SHOOTER_RANKS[index];
  const dialog=document.createElement('dialog');
  rewardDialog=dialog;
  dialog.className='rank-celebration';
  dialog.setAttribute('aria-labelledby','shoot-rank-title');
  dialog.innerHTML=`<div class="rank-confetti" aria-hidden="true">${Array.from({length:20},(_,i)=>`<i style="left:${i*5}%;animation-delay:-${i*.17}s"></i>`).join('')}</div><div class="rank-celebration-content"><span class="rank-celebration-eyebrow">ОДОН ХАРВААНЫ ШИНЭ ЦОЛ · ${index+1} / 9</span><div class="rank-celebration-medal" aria-hidden="true">${rank.icon}</div><h2 id="shoot-rank-title">Баяр хүргэе!</h2><p>Чи <strong>${rank.name}</strong> цол хүртлээ!</p><p class="rank-celebration-note">Үсэг бүрийг олж, шинэ үгсээ бүтээцгээе.</p><button class="primary-button" autofocus>Үргэлжлүүлэх ✨</button></div>`;
  document.body.append(dialog);
  dialog.addEventListener('close',()=>{dialog.remove();if(rewardDialog===dialog)rewardDialog=undefined;$('#shoot-next')?.focus({preventScroll:true});},{once:true});
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.showModal();
}
