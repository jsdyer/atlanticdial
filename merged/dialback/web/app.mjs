import { catalog, comparison, opponent, pairQuestion, pairQuiz, fromHash, toHash, view, percent, delta, quiz, csv } from './model.mjs';

const $ = id => document.getElementById(id);
function element(tag, text, className) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function pressed(el, state) {
  el.setAttribute('aria-pressed', String(state));
}
function short(name) {
  return name.replace(' years and over','+').replace(' years','').replace(' to ','–');
}

let context;
$('sound').onclick = async () => {
  try {
    if (!context) context = new AudioContext();
    await context.resume();
    const on = $('sound').getAttribute('aria-pressed') !== 'true';
    pressed($('sound'), on);
    $('sound').textContent = on ? 'Sound on' : 'Sound off';
    tick();
  } catch {
    $('notice').textContent = 'Sound is unavailable in this browser.';
  }
};
function tick() {
  if (!context || $('sound').getAttribute('aria-pressed') !== 'true') return;
  const now = context.currentTime;
  const osc = context.createOscillator(), gain = context.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(780, now);
  osc.frequency.exponentialRampToValueAtTime(190, now + .045);
  gain.gain.setValueAtTime(.16, now);
  gain.gain.exponentialRampToValueAtTime(.001, now + .06);
  osc.connect(gain).connect(context.destination);
  osc.start(now);
  osc.stop(now + .07);
}

function start(db) {
  let state = fromHash(db, location.hash);
  const remembered = { place:'ca', audience:'teens' };
  const label = format => db.formats[format][0];
  const years = db.tables.place.years;
  const min = years[0], max = years.at(-1);
  const knob = $('knob');
  const year = $('year');
  year.min = min;
  year.max = max;
  knob.setAttribute('aria-valuemin', min);
  knob.setAttribute('aria-valuemax', max);
  $('labels').replaceChildren(...years.map(y => element('span', String(y).slice(-2))));
  $('capture').textContent = 'Snapshot checked ' + db.captured + '. ';
  $('loading').hidden = true;
  $('explorer').hidden = false;
  $('play').disabled = $('versus').disabled = $('radioMode').disabled = false;

  function update(changes) {
    const next = { ...state, ...changes };
    if (state.vs && !Object.hasOwn(changes,'vs')) {
      if (next.mode!==state.mode) next.vs = opponent(db,next);
      else if (next.group===state.vs) next.vs = state.group;
    }
    if (toHash(next) === toHash(state)) return;
    state = next;
    tick();
    history.replaceState(null, '', toHash(state));
    render();
  }
  function tune(value) {
    update({ year:Math.min(max, Math.max(min, Math.round(value))) });
  }
  function lists(id, items, key, describe) {
    const target = $(id);
    const focus = target.contains(document.activeElement) ? document.activeElement.dataset.key : '';
    const scale = items[0]?.value || 1;
    const buttons = items.map(({ key:choice, rank, value }) => {
      const button = element('button', null, 'row');
      const name = describe(choice);
      const bar = element('span', null, 'bar');
      const fill = element('i');
      fill.style.width = (value ?? 0) * 100 / scale + '%';
      bar.append(fill);
      button.dataset.key = choice;
      pressed(button, choice === state[key]);
      button.setAttribute('aria-label', name + (rank ? ', rank ' + rank + ', ' + percent(value) : ', no published value'));
      button.append(element('small', rank ?? '–'), element('span', name), bar, element('b', percent(value)));
      button.onclick = () => update({ [key]:choice });
      return button;
    });
    target.replaceChildren(...buttons);
    buttons.find(b => b.dataset.key === focus)?.focus({ preventScroll:true });
  }

  function render() {
    const { mode, group, year:y, format } = state;
    const { table, current, formats, groups, trend } = view(db,state);
    const national = mode === 'audience';
    const name = short(table.groups[group]);
    const audience = national ? name + ' · Canada' : name;
    remembered[mode] = group;
    $('notice').textContent = '';
    for (const key of ['place','audience']) pressed($(key), mode === key);
    const select = $('group');
    if (select.dataset.mode !== mode) {
      select.dataset.mode = mode;
      select.setAttribute('aria-label', national ? 'Canadian age group' : 'Canada or province');
      select.replaceChildren(...Object.entries(table.groups).map(([k,v]) => new Option(short(v), k)));
    }
    select.value = group;
    $('coverage').textContent = national ? 'Canada only' : 'Ages 12+';
    $('export').title = 'Download all ' + table.records.length + ' rows in this table';
    $('location').textContent = audience + ' · ' + y;
    $('value').textContent = percent(current?.value);
    $('station').textContent = label(format);
    $('unit').textContent = current ? 'of radio listening time' : 'No published value';
    year.value = y;
    knob.setAttribute('aria-valuenow', y);
    knob.style.setProperty('--angle', ((y-min)/(max-min)*260-130) + 'deg');
    $('prev').disabled = y === min;
    $('next').disabled = y === max;
    $('year-label').textContent = y;
    for (const [i,preset] of db.presets.entries()) {
      pressed($('presets').querySelectorAll('button')[i], toHash(preset) === toHash(state));
    }
    $('rank-year').textContent = y;
    $('rank-heading').textContent = audience;
    lists('rank', formats, 'format', label);
    $('definition').textContent = label(format) + ' · ' + db.formats[format][1] +
      (y === 1999 ? ' Dance has no entry for 1999.' : '');
    $('history-heading').textContent = label(format) + ' · ' + audience;
    $('change').textContent = delta(trend);
    const peak = Math.max(1,...trend.map(t => t.value ?? 0));
    const focus = $('trend').contains(document.activeElement);
    $('trend').replaceChildren(...trend.map(t => {
      const button = element('button');
      const bar = element('i');
      bar.style.height = ((t.value ?? 0)/peak*68) + '%';
      const text = percent(t.value);
      button.append(element('b',text), bar, element('span',String(t.year).slice(2)));
      button.setAttribute('aria-label', t.year + ', ' + (t.value == null ? 'no published value' : text));
      pressed(button, t.year === y);
      button.onclick = () => tune(t.year);
      return button;
    }));
    if (focus) $('trend').querySelector('[aria-pressed=true]').focus({preventScroll:true});
    $('compare-type').textContent = national ? 'Listening time by age · Canada only' : 'Listening time across provinces · Ages 12+';
    $('compare-heading').textContent = label(format) + ' in ' + y;
    $('compare-note').textContent = national ?
      'Choose a national audience. The 18+ groups include all the adult age bands.' :
      'Choose a province. Canada overall · ' + percent(table.get({ ...state,group:'ca' })?.value) + '.';
    lists('comparison', groups, 'group', key => short(table.groups[key]));
    const number = table.number;
    const code = number.replace(/(..)(..)(....)/, '$1-$2-$3-01');
    $('fact').textContent = [table.labels[format],audience,y,percent(current?.value)].join(' · ');
    $('source').textContent = current ?
      number + '.csv, line ' + current.line + ' (including header) · Vector ' + current.vector +
      ' · Coordinate ' + current.coordinate + ' · Share of radio listening time' :
      'The table contains no row for this format, audience and year. No zero is inferred.';
    $('selection-link').href = toHash(state);
    $('table-link').textContent = 'Table ' + code;
    $('table-link').href = 'https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=' + number + '01';
    $('zip-link').href = table.zip;
    displayMode(table);
  }

  const names = (mode,key) => short(db.tables[mode].groups[key]);
  for (const [key,[name]] of Object.entries(db.formats)) {
    $('format').add(new Option(name,key));
  }
  for (const y of years) $('duo-year').add(new Option(y,y));
  function compare() {
    update({ vs:opponent(db,state) });
    $('versus').parentElement.scrollIntoView({block:'start'});
    $('group').focus({preventScroll:true});
  }
  $('radioMode').onclick = () => update({ vs:null });
  $('versus').onclick = () => { if (!state.vs) compare(); };
  $('compareWith').onclick = compare;
  $('duo-year').onchange = () => tune(Number($('duo-year').value));
  $('format').onchange = () => update({format:$('format').value});
  $('other').onchange = () => update({vs:$('other').value});
  $('swap').onclick = () => update({group:state.vs,vs:state.group});
  $('duo-source').onclick = () => $('evidence').focus();
  for (const seed of db.pairs) {
    const button = element('button',seed.label);
    button.title = names(seed.mode,seed.group) + ' vs ' + names(seed.mode,seed.vs);
    button.onclick = () => update(seed);
    $('matchups').append(button);
  }

  async function copy(hash, target, message) {
    const url = new URL(hash, location.href).href;
    try {
      await navigator.clipboard.writeText(url);
      target.textContent = message;
    } catch { target.textContent = url; }
  }
  function copyChallenge(pair, target) {
    return copy(toHash(pair) + '&challenge=1', target, 'Question copied without the answer.');
  }
  $('challenge').onclick = () => copyChallenge(state,$('challenge-result'));

  function displayMode(table) {
    const {mode,group,format,vs} = state;
    const paired = Boolean(vs);
    $('format').value = format;
    $('stereo').hidden = $('other').hidden = !paired;
    $('radioView').hidden = paired;
    $('pair-source').hidden = !paired;
    pressed($('versus'),paired);
    pressed($('radioMode'),!paired);
    $('scope').classList.toggle('paired',paired);
    $('compareWith').textContent = 'Compare with ' + names(mode,opponent(db,state)) + ' →';
    if (!paired) return;
    $('other').replaceChildren(...Object.entries(table.groups)
      .filter(([key])=>key!==group).map(([key,name])=>new Option(short(name),key)));
    $('other').value = vs;
    $('challenge-result').textContent = '';
    for (const [i,seed] of db.pairs.entries()) {
      pressed($('matchups').children[i],toHash(seed)===toHash(state));
    }
    renderPair(table);
  }

  function renderPair(table) {
    const {mode,group,year,format,vs} = state;
    const result = comparison(db,state);
    const {current,all,trend,peak,maximum} = result;
    const a = names(mode,group), b = names(mode,vs);
    const {left,right,gap} = current;
    const higher = gap>0 ? a : b;
    const points = n => Math.abs(n).toFixed(1) + ' percentage point' + (Math.abs(n)===1 ? '' : 's');
    $('scope-note').textContent = mode==='place' ? 'Ages 12+' : 'Canada only';
    $('duo-year').value = year;
    $('duo-title').textContent = label(format) + ' · ' + year;
    const cards = [left,right].map((record,i)=>{
      const card = element('div',null,'meter');
      card.append(element('span',i?b:a), element('strong',percent(record?.value)));
      return card;
    });
    $('meters').replaceChildren(...cards);
    $('gap').textContent = gap===null ? 'No comparison for this year. Try another year.' :
      gap===0 ? 'The two reported shares are equal.' : higher + ' had the higher share by ' + points(gap) + '.';
    $('challenge').disabled = !gap;
    $('challenge').title = gap ? 'Share one question. Your friend picks the higher share.' :
      'Choose two different published shares to make a question.';
    $('highlights').hidden = !result.widest || result.widest===result.closest;
    for (const key of ['widest','closest']) {
      const row = result[key];
      if (!row) continue;
      const title = key==='widest' ? 'Widest gap' : 'Closest';
      const button = $(key);
      button.replaceChildren(element('span',title + ' · ' + row.year),element('b',points(row.gap)));
      pressed(button,row.year===year);
      button.onclick = () => tune(row.year);
    }
    const overlap = [group,vs].some(code=>code.endsWith('plus')) && group[0]===vs[0];
    $('overlap').textContent = mode==='audience' && overlap ? 'The 18+ total includes the narrower age group.' :
      mode==='place' && [group,vs].includes('ca') ? 'Canada’s total includes the province shown.' : '';
    const activeYear = $('duo-trend').contains(document.activeElement);
    const bars = trend.map(point=>{
      const button = element('button');
      const track = element('span',null,'columns');
      for (const record of [point.left,point.right]) {
        const bar = element('i');
        bar.style.height = ((record?.value ?? 0) * 100 / (peak||1)) + '%';
        track.append(bar);
      }
      if (point.gap===null) track.append(element('span','—'));
      button.append(track,element('b',String(point.year).slice(-2)));
      const describe = record => record ? percent(record.value) : 'unavailable';
      button.title = point.year + ' · ' + a + ' ' + describe(point.left) + ' · ' + b + ' ' + describe(point.right);
      button.setAttribute('aria-label',button.title);
      pressed(button,point.year===year);
      button.onclick = () => tune(point.year);
      return button;
    });
    $('duo-trend').replaceChildren(...bars);
    if (activeYear) bars.find(b=>b.getAttribute('aria-pressed')==='true').focus({preventScroll:true});
    const widest = all[0];
    $('spread-note').textContent = year + ' · ' + (widest.gap===null ? 'No overlap.' :
      label(widest.format) + ' · ' + points(widest.gap)) + '. Pick a format for its history.';
    $('sides').replaceChildren(element('span',a),element('span',b));
    const focus = $('spread').contains(document.activeElement);
    $('spread').replaceChildren(...all.map(row=>{
      const button = element('button');
      const leftPct = percent(row.left?.value), rightPct = percent(row.right?.value);
      button.dataset.key = row.format;
      button.setAttribute('aria-label',label(row.format) + ', ' + a + ' ' + leftPct + ', ' + b + ' ' + rightPct);
      pressed(button,row.format===format);
      button.append(element('b',leftPct),element('span',label(row.format)),element('b',rightPct));
      for (const record of [row.left,row.right]) {
        const track = element('span',null,'meter-bar');
        const bar = element('i');
        bar.style.width = ((record?.value ?? 0)*100/(maximum||1))+'%';
        track.append(bar);
        button.append(track);
      }
      button.onclick = () => {
        update({format:row.format});
        if (matchMedia('(max-width:820px)').matches) {
          $('duo-title').tabIndex = -1;
          $('duo-title').focus({preventScroll:true});
          $('stereo').scrollIntoView({block:'start'});
        }
      };
      return button;
    }));
    if (focus) $('spread').querySelector('[aria-pressed=true]').focus({preventScroll:true});
    $('fact').textContent = table.labels[format] + ' · ' + year + ' · ' + $('scope-note').textContent;
    $('source').textContent = table.number + '.csv · Share of listening time · Lines include header';
    const proof = [left,right].map((record,i)=>{
      const name = i?b:a;
      if (!record) return element('span',name + ' · No published row.');
      const link = element('a',name + ' · ' + percent(record.value) + ' · line ' + record.line +
        ' · ' + record.vector + ' · coordinate ' + record.coordinate);
      link.href = toHash(record);
      return link;
    });
    $('pair-source').replaceChildren(...proof);
  }


  $('group').onchange = event => update({ group:event.target.value });
  for (const mode of Object.keys(db.tables)) {
    $(mode).onclick = () => update({ mode,group:remembered[mode] });
  }
  for (const preset of db.presets) {
    const button = element('button',preset.label);
    button.onclick = () => update({...preset,vs:null});
    $('presets').append(button);
  }
  year.oninput = () => tune(+year.value);
  $('prev').onclick = () => tune(state.year-1);
  $('next').onclick = () => tune(state.year+1);
  knob.onkeydown = event => {
    const choices = { ArrowLeft:state.year-1, ArrowDown:state.year-1, ArrowRight:state.year+1,
      ArrowUp:state.year+1, Home:min, End:max, PageUp:state.year+2, PageDown:state.year-2 };
    if (Object.hasOwn(choices,event.key)) {
      event.preventDefault();
      tune(choices[event.key]);
    }
  };
  function point(event) {
    const rect = knob.getBoundingClientRect();
    const dx = event.clientX - rect.left - rect.width/2;
    const dy = event.clientY - rect.top - rect.height/2;
    if (Math.hypot(dx,dy) < 7) return;
    const angle = Math.atan2(dx,-dy)*180/Math.PI;
    if (Math.abs(angle) > 165) return;
    tune(min + (angle+130)/260*(max-min));
  }
  knob.onpointerdown = event => {
    knob.setPointerCapture(event.pointerId);
    point(event);
  };
  knob.onpointermove = event => {
    if (knob.hasPointerCapture(event.pointerId)) point(event);
  };
  knob.onwheel = event => {
    if (document.activeElement !== knob) return;
    event.preventDefault();
    tune(state.year - Math.sign(event.deltaY));
  };

  $('show-source').onclick = () => $('evidence').focus();
  $('selection-link').onclick = () => $('explorer').scrollIntoView();
  $('share').onclick = () => copy(toHash(state),$('notice'),'Link copied.');
  $('export').onclick = () => {
    const table = db.tables[state.mode];
    const a = element('a');
    a.href = URL.createObjectURL(new Blob([csv(table)], { type:'text/csv;charset=utf-8' }));
    a.download = 'dial-back-' + table.number + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  function method() {
    $('method').open = true;
    $('method').scrollIntoView();
  }
  const requestedChallenge = () => new URLSearchParams(location.hash.slice(1)).get('challenge') === '1';
  function checkLink() {
    if (location.hash === '#method') return method();
    if (!requestedChallenge()) return;
    const question = pairQuestion(db,state);
    if (question) play(true,question);
    else $('notice').textContent = 'This question needs two different published shares. Try another comparison.';
  }
  window.addEventListener('hashchange', () => {
    if ($('quiz').open) $('quiz').close();
    if (location.hash === '#main') history.replaceState(null, '', toHash(state));
    else if (location.hash !== '#method') {
      state = fromHash(db,location.hash);
      render();
      $('explorer').scrollIntoView();
    }
    checkLink();
  });

  function play(duel=false, question=null) {
    const rounds = question ? [question] : duel ? pairQuiz(db,state.mode) : quiz(db);
    pressed($('duel'),duel);
    pressed($('classic'),!duel);
    let score = 0;
    function ask(i) {
      const { winner, choices, pair } = rounds[i];
      const table = db.tables[winner.mode];
      const describe = row => duel ? names(row.mode,row.group) : label(row.format);
      $('round').textContent = question ? 'Shared question' :
        'Round ' + (i+1) + ' / ' + rounds.length + ' · ' + score + ' correct';
      $('question').textContent = duel ? label(winner.format) + ' · ' + winner.year :
        table.groups[winner.group] + ', ' + winner.year;
      $('prompt').textContent = duel ?
        (winner.mode==='place' ? 'Where did this format have a higher share of radio listening time among people aged 12 and up?' :
          'Which national age group gave this format a higher share of its radio listening time in Canada?') :
        'Which format took the biggest share of radio listening time among people aged 12 and up?';
      $('answer').textContent = $('copy-status').textContent = '';
      $('inspect').hidden = $('advance').hidden = $('proof').hidden = $('copy-round').hidden = true;
      const buttons = choices.map(choice => {
        const button = element('button',describe(choice));
        button.onclick = () => {
          const correct = choice === winner;
          if (correct) score++;
          const peak = winner.value;
          buttons.forEach((b,j) => {
            b.disabled = true;
            b.textContent += ' · ' + percent(choices[j].value);
            b.style.setProperty('--share',(choices[j].value/peak*100)+'%');
            if (choices[j] === winner) b.className = 'winner';
            else if (b === button) b.className = 'incorrect';
          });
          const last = i === rounds.length-1;
          $('answer').textContent = (correct ? 'Correct! ' : 'The leader was ') +
            describe(winner) + ' with ' + percent(winner.value) + '. ' +
            (last ? 'Final score ' : 'Score ') + score + '/' + (i+1) + '.';
          const number = table.number.replace(/(..)(..)(....)/, '$1-$2-$3-01');
          const source = element('a','Statistics Canada ' + number + ' (ZIP)');
          source.href = table.zip;
          const rows = choices.map(x => describe(x) + ' · line ' + x.line + ' · ' + x.vector);
          $('proof').replaceChildren(source,
            element('p',table.number + '.csv including header'), ...rows.map(row => element('p',row)));
          $('inspect').hidden = $('advance').hidden = $('proof').hidden = false;
          $('copy-round').hidden = !duel;
          $('copy-round').onclick = () => copyChallenge(pair,$('copy-status'));
          $('inspect').textContent = last ? 'See chart' : 'End & see chart';
          $('inspect').onclick = () => {
            dismiss();
            update(duel ? pair : {...winner,vs:null});
            $('group').focus({preventScroll:true});
            $('explorer').scrollIntoView();
          };
          $('advance').textContent = question ? 'Play a full game' : last ? 'Play again' : 'Next round';
          $('advance').onclick = last ? () => play(duel) : () => ask(i+1);
          $('advance').focus();
        };
        return button;
      });
      $('choices').replaceChildren(...buttons);
      $('question').focus({preventScroll:true});
      $('quiz').scrollTop = 0;
    }
    if (!question && requestedChallenge()) history.replaceState(null,'',toHash(state));
    if (!$('quiz').open) $('quiz').showModal();
    ask(0);
  }
  function dismiss() {
    if (requestedChallenge()) history.replaceState(null,'',toHash(state));
    $('quiz').close();
  }
  $('play').onclick = () => play(Boolean(state.vs));
  $('classic').onclick = () => play();
  $('duel').onclick = () => play(true);
  $('close').onclick = dismiss;
  $('quiz').oncancel = dismiss;
  render();
  checkLink();
}


fetch(new URL('./radio.json',import.meta.url)).then(response => {
  if (!response.ok) throw new Error('Radio archive unavailable');
  return response.json();
}).then(data => start(catalog(data))).catch(error => {
  console.error(error);
  $('explorer').hidden = true;
  $('loading').hidden = false;
  $('loading').textContent = 'The archive could not load. Reload the page or open the original tables below.';
});
