import {dateAt, week} from "./schedule.mjs";

// Use the exact listening destinations published by each station.
// Other stations open directly. No player is contacted until requested.
const players = {
  ok: "https://oksocietyradio.com/player.php",
  seaside: "https://seasidefm1059.radioca.st/;",
  vowr: "https://c21.radioboss.fm/stream/193",
};
const bands = {
  FM: [88, 108, 5],
  AM: [530, 1710, 3],
  WEB: [0, 1, 0],
};
export function presets(stations) {
  const order = Object.keys(bands);
  return Object.entries(stations).map(([id, station]) => {
    const match = station.frequency.match(/^([\d.]+) (FM|AM)$/);
    const band = match ? match[2] : "WEB";
    const value = match ? Number(match[1]) : .5;
    const [low, high] = bands[band];
    return {id, station, band, position: (value-low)/(high-low)};
  }).sort((a,b) => order.indexOf(a.band)-order.indexOf(b.band) || a.position-b.position);
}
export function nearest(items, band, point) {
  return items.filter(item => item.band === band).reduce((best,item) =>
    Math.abs(item.position-point) < Math.abs(best.position-point) ? item : best);
}
export function nextShow(rows, id, now) {
  return rows.find(row => row.show.station === id && row.end > now);
}

export function setupRadio(data) {
  const $ = id => document.getElementById(id);
  const stations = presets(data.stations);
  const chosen = new URLSearchParams(location.search).get("station");
  let index = stations.findIndex(item => item.id === chosen);
  if (index < 0) index = Math.max(0, stations.findIndex(item => item.id === "seaside"));
  const knob = $("knob"), preset = $("preset"), scale = $("scale");
  const open = $("open-player"), player = $("player");
  let audio, rows, date;

  // A brief synthetic mechanical switch sound. Never mix in a broadcast.
  function tick() {
    if (!$("clicks").checked) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === "suspended") audio.resume().catch(() => {});
      const osc = audio.createOscillator(), volume = audio.createGain();
      const start = audio.currentTime;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(950,start);
      osc.frequency.exponentialRampToValueAtTime(100,start+.032);
      volume.gain.setValueAtTime(.12,start);
      volume.gain.exponentialRampToValueAtTime(.001,start+.04);
      osc.connect(volume).connect(audio.destination);
      osc.start(start);
      osc.stop(start+.045);
    } catch { $("clicks").checked = false; $("clicks").disabled = true; }
  }
  if (!window.AudioContext) $("clicks").parentElement.hidden = true;
  $("clicks").onchange = tick;

  function programme() {
    const {id,station} = stations[index];
    const now = Date.now();
    const today = dateAt(now,"UTC");
    if (today !== date) { rows = week(data,now,"UTC"); date = today; }
    const show = nextShow(rows,id,now);
    let message = "No programme in this week’s selection. Check the station schedule.";
    if (show) {
      const time = new Intl.DateTimeFormat("en-CA", {timeZone:station.zone,weekday:"short",
        hour:"numeric",minute:"2-digit",timeZoneName:"short"}).format(show.start);
      message = (show.start <= now ? "Scheduled now" : "Next listed show") + " · " +
        show.show.title + " · " + time + " at the station";
    }
    if ($("when").textContent !== message) $("when").textContent = message;
    $("station-source").href = show?.show.source || station.source;
  }

  function drawScale({band,position}) {
    const marks = $("marks");
    marks.replaceChildren();
    const [low,high,steps] = bands[band];
    for (let i=0; i<=steps; i++) {
      const label = document.createElement("span");
      const point = steps ? i/steps : .5;
      label.style.left = point*100+"%";
      label.textContent = steps ? Math.round(low+point*(high-low)) : "WEB";
      marks.append(label);
    }
    for (const item of stations.filter(item => item.band === band)) {
      const spot = document.createElement("b");
      spot.style.left = item.position*100+"%";
      marks.append(spot);
    }
    scale.querySelector(".needle").style.left = position*100+"%";
  }

  function closePlayer() {
    player.replaceChildren();
    open.textContent = "Open player here";
    open.setAttribute("aria-expanded","false");
  }
  open.onclick = () => {
    if (player.firstChild) return closePlayer();
    const {id,station} = stations[index];
    if (!Object.hasOwn(players,id)) return;
    const frame = document.createElement("iframe");
    frame.title = station.name + " station player";
    frame.referrerPolicy = "no-referrer";
    frame.sandbox = "allow-scripts allow-same-origin allow-popups";
    if (id !== "ok") frame.className = "compact-player";
    frame.src = players[id];
    player.append(frame);
    open.textContent = "Close player";
    open.setAttribute("aria-expanded","true");
    frame.scrollIntoView({block:"nearest"});
  };
  window.addEventListener("pagehide",closePlayer);
  window.addEventListener("message", event => {
    if (event.origin === location.origin && event.source === parent && event.data === "coolcode:pause") closePlayer();
  });

  function tune(next,initial=false) {
    next = Math.max(0,Math.min(stations.length-1,next));
    if (!initial && index === next) return;
    index = next;
    closePlayer();
    if (!initial) tick();
    const item = stations[index], {id,station} = item;
    preset.value = id;
    knob.style.setProperty("--angle",(-140+280*index/Math.max(1,stations.length-1))+"deg");
    knob.setAttribute("aria-valuenow",String(index+1));
    knob.setAttribute("aria-valuetext",station.name+", "+station.frequency+", "+station.town);
    drawScale(item);
    $("frequency").textContent = station.frequency;
    $("town").textContent = station.town+" · "+station.province;
    $("station").textContent = station.name;
    // The archived listening diaries identify provinces and formats, never a particular station.
    const region = {NS:'ns', NB:'nb', PEI:'pe', NL:'nl'}[station.province];
    const archive = $("dial-back");
    archive.href = '/atlanticdial/dialback/' + (region ? '#place='+region+'&year=2007&format=country&vs=ca' : '');
    archive.textContent = region ? 'Country radio in 2007 · '+station.province+' vs Canada →'
      : 'Explore Canadian radio listening, 1999–2007 →';
    programme();
    open.hidden = !Object.hasOwn(players,id);
    $("listen").href = station.listen;
    $("listen").textContent = "Listen at "+station.name+" ↗";
    $("player-note").textContent = open.hidden
      ? "Opens the broadcaster’s listening page in a new tab."
      : "Opens the station’s player. Allow a moment, then press play. If it stays blank, try the station link.";
    const link = new URL(location.href);
    link.search = "";
    link.searchParams.set("station",id);
    link.hash = "play";
    $("permalink").href = link.href;
    $("permalink").textContent = "Station permalink ↗";
  }

  for (const {id,station} of stations) preset.add(new Option(station.frequency+" · "+station.name,id));
  preset.onchange = () => tune(preset.selectedIndex);
  $("back").onclick = () => tune((index+stations.length-1)%stations.length);
  $("forward").onclick = () => tune((index+1)%stations.length);
  knob.setAttribute("aria-valuemax",String(stations.length));
  knob.onkeydown = event => {
    const keys = {ArrowRight:index+1,ArrowUp:index+1,ArrowLeft:index-1,ArrowDown:index-1,
      PageUp:index+3,PageDown:index-3,Home:0,End:stations.length-1};
    if (!Object.hasOwn(keys,event.key)) return;
    event.preventDefault();
    tune(keys[event.key]);
  };
  let drag;
  knob.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    knob.setPointerCapture(event.pointerId);
    drag = {x:event.clientX,y:event.clientY,index,moved:false};
  };
  knob.onpointermove = event => {
    if (!drag || !knob.hasPointerCapture(event.pointerId)) return;
    const dx = event.clientX-drag.x, dy = drag.y-event.clientY;
    const steps = Math.round((Math.abs(dx)>Math.abs(dy) ? dx : dy)/16);
    if (steps) drag.moved = true;
    if (drag.moved) tune(drag.index+steps);
  };
  knob.onpointerup = event => {
    if (drag && !drag.moved && knob.hasPointerCapture(event.pointerId)) {
      const rect = knob.getBoundingClientRect();
      const step = event.clientX < rect.left+rect.width/2 ? -1 : 1;
      tune((index+step+stations.length)%stations.length);
    }
    drag = null;
  };
  knob.onlostpointercapture = () => { drag = null; };
  function scan(event) {
    const rect = scale.getBoundingClientRect();
    const match = nearest(stations,stations[index].band,(event.clientX-rect.left)/rect.width);
    tune(stations.indexOf(match));
  }
  scale.onpointerdown = event => { scale.setPointerCapture(event.pointerId); scan(event); };
  scale.onpointermove = event => { if (scale.hasPointerCapture(event.pointerId)) scan(event); };

  tune(index,true);
  $("boot").hidden = true;
  $("radio").hidden = false;
  setInterval(programme,30000);
  document.addEventListener("visibilitychange",() => { if (!document.hidden) programme(); });
}
