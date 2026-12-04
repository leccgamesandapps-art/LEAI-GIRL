import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Agent, PERSONALITIES } from './agent.js';

const state = {
  scene: null, camera: null, renderer: null, controls: null,
  clock: new THREE.Clock(), agents: [], interactiveObjects: [],
  player: null, keys: {}, pointerLocked: false,
  timeOfDay: 0.3, dayLength: 180, decisionInterval: 3.2,
  activityLog: [], selectedAgent: null, isPlaying: false,
  settings: { agentCount: 5, speed: 'normal', sound: true, apiKey: '' }
};

const $ = id => document.getElementById(id);
const mainMenu = $('main-menu');
const settingsPanel = $('settings-panel');
const gameUI = $('game-ui');
const loading = $('loading');
const dialogueBox = $('dialogue-box');
const inspectPanel = $('inspect-panel');
const activityLogEl = $('activity-log');
const interactPrompt = $('interact-prompt');

async function init() {
  loading.classList.remove('hidden');
  state.scene = new THREE.Scene();
  state.scene.background = new THREE.Color(0xb8d4e8);
  state.scene.fog = new THREE.Fog(0xb8d4e8, 35, 70);
  state.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 120);
  state.camera.position.set(0, 8, 18);
  state.renderer = new THREE.WebGLRenderer({ antialias: true });
  state.renderer.setSize(window.innerWidth, window.innerHeight);
  state.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  state.renderer.shadowMap.enabled = true;
  state.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(state.renderer.domElement);
  const ambient = new THREE.AmbientLight(0xffffff, 0.55);
  state.scene.add(ambient);
  state.sun = new THREE.DirectionalLight(0xfff5e0, 1.1);
  state.sun.position.set(20, 30, 10);
  state.sun.castShadow = true;
  state.sun.shadow.mapSize.set(2048, 2048);
  state.sun.shadow.camera.near = 1;
  state.sun.shadow.camera.far = 80;
  state.sun.shadow.camera.left = -40;
  state.sun.shadow.camera.right = 40;
  state.sun.shadow.camera.top = 40;
  state.sun.shadow.camera.bottom = -40;
  state.scene.add(state.sun);
  const hemi = new THREE.HemisphereLight(0x87ceeb, 0xc4a484, 0.35);
  state.scene.add(hemi);
  const groundGeo = new THREE.PlaneGeometry(70, 70, 20, 20);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0xf0ebe0, roughness: 0.92, metalness: 0.02 });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  state.scene.add(ground);
  const grid = new THREE.GridHelper(70, 35, 0xcfc9bc, 0xe5e0d4);
  grid.position.y = 0.02;
  state.scene.add(grid);
  buildPlayground();
  setupPlayer();
  state.controls = new OrbitControls(state.camera, state.renderer.domElement);
  state.controls.enableDamping = true;
  state.controls.maxPolarAngle = Math.PI / 2.1;
  state.controls.minDistance = 4;
  state.controls.maxDistance = 45;
  state.controls.target.set(0, 1, 0);
  window.addEventListener('resize', onResize);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  document.addEventListener('pointerlockchange', () => {
    state.pointerLocked = document.pointerLockElement === state.renderer.domElement;
  });
  state.renderer.domElement.addEventListener('click', () => {
    if (state.isPlaying && !state.pointerLocked) state.renderer.domElement.requestPointerLock();
  });
  document.addEventListener('mousemove', onMouseMove);
  setupUI();
  loading.classList.add('hidden');
  mainMenu.classList.remove('hidden');
}

function buildPlayground() {
  for (let i = 0; i < 14; i++) {
    const size = 0.4 + Math.random() * 1.1;
    const geo = new THREE.DodecahedronGeometry(size, 0);
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(0.08, 0.15, 0.45 + Math.random() * 0.2), roughness: 0.85 });
    const rock = new THREE.Mesh(geo, mat);
    rock.position.set((Math.random() - 0.5) * 50, size * 0.4, (Math.random() - 0.5) * 50);
    rock.rotation.set(Math.random(), Math.random(), Math.random());
    rock.castShadow = true; rock.receiveShadow = true;
    state.scene.add(rock);
  }
  for (let i = 0; i < 9; i++) {
    const tree = createTree();
    tree.position.set((Math.random() - 0.5) * 48, 0, (Math.random() - 0.5) * 48);
    if (tree.position.length() < 8) tree.position.multiplyScalar(1.8);
    state.scene.add(tree);
  }
  const ball = createBall(); ball.position.set(4, 0.5, 3); state.scene.add(ball);
  state.interactiveObjects.push({ mesh: ball, name: 'bouncy ball', position: ball.position });
  const bench = createBench(); bench.position.set(-6, 0, 5); state.scene.add(bench);
  state.interactiveObjects.push({ mesh: bench, name: 'wooden bench', position: bench.position });
  const box = createToyBox(); box.position.set(7, 0.4, -4); state.scene.add(box);
  state.interactiveObjects.push({ mesh: box, name: 'toy box', position: box.position });
  for (let i = 0; i < 3; i++) {
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.25, 12), new THREE.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.7 }));
    plat.position.set((Math.random() - 0.5) * 30, 0.12, (Math.random() - 0.5) * 30);
    plat.receiveShadow = true; state.scene.add(plat);
  }
}

function createTree() {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 2.2, 8), new THREE.MeshStandardMaterial({ color: 0x8b6914, roughness: 0.8 }));
  trunk.position.y = 1.1; trunk.castShadow = true; group.add(trunk);
  const foliage = new THREE.Mesh(new THREE.SphereGeometry(1.4, 10, 8), new THREE.MeshStandardMaterial({ color: 0x5a9e6f, roughness: 0.75 }));
  foliage.position.y = 2.8; foliage.castShadow = true; group.add(foliage);
  const foliage2 = new THREE.Mesh(new THREE.SphereGeometry(1.0, 8, 6), new THREE.MeshStandardMaterial({ color: 0x6bb07e, roughness: 0.75 }));
  foliage2.position.set(0.5, 3.3, 0.3); group.add(foliage2);
  return group;
}
function createBall() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), new THREE.MeshStandardMaterial({ color: 0xff8fab, roughness: 0.4, metalness: 0.1 }));
  mesh.castShadow = true; return mesh;
}
function createBench() {
  const group = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.15, 0.7), new THREE.MeshStandardMaterial({ color: 0xc4a574 }));
  seat.position.y = 0.55; seat.castShadow = true; group.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.7, 0.12), new THREE.MeshStandardMaterial({ color: 0xb8956a }));
  back.position.set(0, 0.95, -0.3); group.add(back);
  for (const x of [-0.9, 0.9]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.12), new THREE.MeshStandardMaterial({ color: 0x8b6914 }));
    leg.position.set(x, 0.27, 0.2); group.add(leg);
    const leg2 = leg.clone(); leg2.position.z = -0.25; group.add(leg2);
  }
  return group;
}
function createToyBox() {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 1.1), new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.6 }));
  mesh.castShadow = true; return mesh;
}

function createCharacterMesh(agent) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 0.5, 6, 12), new THREE.MeshStandardMaterial({ color: agent.color, roughness: 0.55 }));
  body.position.y = 0.7; body.castShadow = true; group.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12), new THREE.MeshStandardMaterial({ color: 0xffe4c9, roughness: 0.6 }));
  head.position.y = 1.45; head.castShadow = true; group.add(head); agent.headMesh = head;
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x222233 });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), eyeMat); eyeL.position.set(-0.12, 1.5, 0.32); group.add(eyeL);
  const eyeR = eyeL.clone(); eyeR.position.x = 0.12; group.add(eyeR);
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 6, 10, Math.PI), new THREE.MeshBasicMaterial({ color: 0x553333 }));
  smile.position.set(0, 1.35, 0.33); smile.rotation.x = Math.PI; group.add(smile);
  const armMat = new THREE.MeshStandardMaterial({ color: agent.color, roughness: 0.55 });
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.35, 4, 6), armMat); armL.position.set(-0.45, 0.75, 0); armL.rotation.z = 0.3; group.add(armL);
  const armR = armL.clone(); armR.position.x = 0.45; armR.rotation.z = -0.3; group.add(armR);
  const legMat = new THREE.MeshStandardMaterial({ color: 0x4a5568, roughness: 0.7 });
  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.3, 4, 6), legMat); legL.position.set(-0.18, 0.25, 0); group.add(legL);
  const legR = legL.clone(); legR.position.x = 0.18; group.add(legR);
  group.userData.agentId = agent.id; agent.mesh = group; return group;
}

function setupPlayer() {
  state.player = { position: new THREE.Vector3(0, 1.6, 12), rotation: 0, pitch: 0, velocity: new THREE.Vector3(), speed: 6 };
  state.camera.position.copy(state.player.position);
}

function spawnAgents(count) {
  for (const a of state.agents) { if (a.mesh) state.scene.remove(a.mesh); }
  state.agents = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const r = 5 + Math.random() * 6;
    const pos = new THREE.Vector3(Math.cos(angle) * r, 0, Math.sin(angle) * r);
    const agent = new Agent(i, i, pos);
    const mesh = createCharacterMesh(agent);
    mesh.position.copy(pos); state.scene.add(mesh); state.agents.push(agent);
    agent.addMemory('I woke up in this playground.', 0.8);
    agent.addMemory('There are other beings here.', 0.6);
  }
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(state.clock.getDelta(), 0.05);
  if (state.isPlaying) {
    state.timeOfDay = (state.timeOfDay + dt / state.dayLength) % 1;
    updateLighting();
    updatePlayer(dt);
    for (const agent of state.agents) {
      agent.update(dt, state);
      if (agent.mesh) {
        agent.mesh.position.set(agent.position.x, agent.bobOffset, agent.position.z);
        agent.mesh.rotation.y = agent.rotation;
      }
    }
    updateTimeDisplay();
    checkNearbyAgent();
  }
  if (state.controls && !state.pointerLocked) state.controls.update();
  state.renderer.render(state.scene, state.camera);
}

function updateLighting() {
  const t = state.timeOfDay;
  let intensity = 0.3, sunY = -10;
  const bgColor = new THREE.Color(0x0a0a20);
  if (t > 0.2 && t < 0.8) {
    const dayT = (t - 0.2) / 0.6;
    intensity = 0.6 + Math.sin(dayT * Math.PI) * 0.5;
    sunY = Math.sin(dayT * Math.PI) * 35;
    bgColor.setHSL(0.55, 0.4, 0.55 + Math.sin(dayT * Math.PI) * 0.25);
  } else {
    intensity = 0.15; bgColor.setHSL(0.65, 0.5, 0.08);
  }
  state.sun.intensity = intensity;
  state.sun.position.set(Math.cos(t * Math.PI * 2) * 25, Math.max(2, sunY), Math.sin(t * Math.PI * 2) * 25);
  state.scene.background.copy(bgColor);
  if (state.scene.fog) state.scene.fog.color.copy(bgColor);
}

function updatePlayer(dt) {
  if (!state.pointerLocked) return;
  const speed = state.player.speed * (state.keys['ShiftLeft'] || state.keys['ShiftRight'] ? 1.8 : 1);
  const forward = new THREE.Vector3(); state.camera.getWorldDirection(forward); forward.y = 0; forward.normalize();
  const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
  const move = new THREE.Vector3();
  if (state.keys['KeyW']) move.add(forward);
  if (state.keys['KeyS']) move.sub(forward);
  if (state.keys['KeyA']) move.sub(right);
  if (state.keys['KeyD']) move.add(right);
  if (move.length() > 0) {
    move.normalize().multiplyScalar(speed * dt);
    state.camera.position.add(move);
    state.player.position.copy(state.camera.position);
  }
}

function onMouseMove(e) {
  if (!state.pointerLocked) return;
  const sensitivity = 0.002;
  state.player.rotation -= e.movementX * sensitivity;
  state.player.pitch -= e.movementY * sensitivity;
  state.player.pitch = Math.max(-1.2, Math.min(1.2, state.player.pitch));
  state.camera.rotation.order = 'YXZ';
  state.camera.rotation.y = state.player.rotation;
  state.camera.rotation.x = state.player.pitch;
}

function updateTimeDisplay() {
  const t = state.timeOfDay;
  const hours = Math.floor(t * 24);
  const mins = Math.floor((t * 24 - hours) * 60);
  const period = hours >= 6 && hours < 18 ? 'Day' : 'Night';
  $('time-display').textContent = period + ' — ' + String(hours).padStart(2, '0') + ':' + String(mins).padStart(2, '0');
}

function checkNearbyAgent() {
  let closest = null, minDist = 4;
  const camPos = state.camera.position;
  for (const a of state.agents) {
    const d = camPos.distanceTo(a.position);
    if (d < minDist) { minDist = d; closest = a; }
  }
  if (closest) {
    interactPrompt.classList.remove('hidden');
    interactPrompt.textContent = 'Press E to talk with ' + closest.name;
    state.nearbyAgent = closest;
  } else {
    interactPrompt.classList.add('hidden');
    state.nearbyAgent = null;
  }
}

function setupUI() {
  $('btn-start').onclick = () => startNewGame();
  $('btn-continue').onclick = () => loadGame();
  $('btn-settings').onclick = () => { mainMenu.classList.add('hidden'); settingsPanel.classList.remove('hidden'); };
  $('btn-settings-back').onclick = () => { settingsPanel.classList.add('hidden'); mainMenu.classList.remove('hidden'); };
  $('btn-settings-save').onclick = () => {
    state.settings.agentCount = parseInt($('setting-agents').value);
    state.settings.speed = $('setting-speed').value;
    state.settings.sound = $('setting-sound').checked;
    state.settings.apiKey = $('setting-api-key').value.trim();
    state.decisionInterval = { slow: 5, normal: 3.2, fast: 1.8 }[state.settings.speed];
    settingsPanel.classList.add('hidden'); mainMenu.classList.remove('hidden');
  };
  $('setting-agents').oninput = e => { $('agents-value').textContent = e.target.value; };
  $('btn-inspect-toggle').onclick = () => toggleInspect();
  $('btn-log-toggle').onclick = () => { activityLogEl.classList.toggle('hidden'); if (!activityLogEl.classList.contains('hidden')) renderLog(); };
  $('btn-save').onclick = () => saveGame();
  $('btn-menu').onclick = () => { state.isPlaying = false; document.exitPointerLock(); gameUI.classList.add('hidden'); mainMenu.classList.remove('hidden'); };
  $('inspect-close').onclick = () => inspectPanel.classList.add('hidden');
  $('log-close').onclick = () => activityLogEl.classList.add('hidden');
  $('dialogue-close').onclick = () => dialogueBox.classList.add('hidden');
}

function startNewGame() {
  mainMenu.classList.add('hidden'); loading.classList.remove('hidden');
  setTimeout(() => {
    spawnAgents(state.settings.agentCount);
    state.activityLog = []; state.timeOfDay = 0.28; state.isPlaying = true;
    loading.classList.add('hidden'); gameUI.classList.remove('hidden');
    addActivity('A new playground day begins.');
    $('status-text').textContent = 'The AIs are waking up...';
  }, 400);
}

function onKeyDown(e) {
  state.keys[e.code] = true;
  if (!state.isPlaying) return;
  if (e.code === 'KeyE' && state.nearbyAgent) openDialogue(state.nearbyAgent);
  if (e.code === 'KeyI') {
    if (state.nearbyAgent) { state.selectedAgent = state.nearbyAgent; showInspect(state.selectedAgent); }
    else toggleInspect();
  }
  if (e.code === 'Escape') { document.exitPointerLock(); dialogueBox.classList.add('hidden'); }
}
function onKeyUp(e) { state.keys[e.code] = false; }

function openDialogue(agent) {
  document.exitPointerLock();
  dialogueBox.classList.remove('hidden');
  $('dialogue-name').textContent = agent.name;
  $('dialogue-text').textContent = agent.respondToPlayer('hello', state);
  $('status-text').textContent = 'Talking with ' + agent.name;
  const choices = $('dialogue-choices'); choices.innerHTML = '';
  ['How are you feeling?', 'What are you doing?', 'Do you remember anything?', 'Want to be friends?', 'Tell me about yourself'].forEach(opt => {
    const btn = document.createElement('button'); btn.textContent = opt;
    btn.onclick = () => {
      const reply = agent.respondToPlayer(opt, state);
      $('dialogue-text').textContent = reply;
      addActivity(agent.name + ': "' + reply.slice(0, 60) + '..."');
    };
    choices.appendChild(btn);
  });
}

function showInspect(agent) {
  state.selectedAgent = agent;
  inspectPanel.classList.remove('hidden');
  $('inspect-name').textContent = agent.name;
  $('inspect-personality').textContent = agent.traits.join(', ') + ' — likes ' + agent.likes.join(', ');
  $('inspect-emotion').innerHTML = '<span class="emotion-' + agent.emotion + '">' + agent.emotion + '</span> (' + Math.round(agent.emotionIntensity * 100) + '%)';
  $('inspect-activity').textContent = agent.currentAction;
  $('inspect-goal').textContent = agent.currentGoal;
  const relList = $('inspect-relationships'); relList.innerHTML = '';
  for (const [id, rel] of Object.entries(agent.relationships)) {
    const other = state.agents.find(a => a.id == id);
    if (other) { const li = document.createElement('li'); li.textContent = other.name + ': affinity ' + rel.affinity.toFixed(2); relList.appendChild(li); }
  }
  if (!relList.children.length) relList.innerHTML = '<li>No strong relationships yet</li>';
  const memList = $('inspect-memories'); memList.innerHTML = '';
  agent.memories.slice(0, 6).forEach(m => { const li = document.createElement('li'); li.textContent = m.text; memList.appendChild(li); });
  const decList = $('inspect-decisions'); decList.innerHTML = '';
  agent.recentDecisions.slice(0, 5).forEach(d => { const li = document.createElement('li'); li.textContent = d.text; decList.appendChild(li); });
}

function toggleInspect() {
  if (inspectPanel.classList.contains('hidden')) {
    if (state.selectedAgent) showInspect(state.selectedAgent);
    else if (state.agents[0]) showInspect(state.agents[0]);
  } else inspectPanel.classList.add('hidden');
}

function addActivity(text) {
  state.activityLog.unshift({ text, time: Date.now() });
  if (state.activityLog.length > 50) state.activityLog.pop();
  $('status-text').textContent = text;
  if (!activityLogEl.classList.contains('hidden')) renderLog();
}
function renderLog() {
  $('log-content').innerHTML = state.activityLog.slice(0, 30).map(e => '<div style="padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.06)">' + e.text + '</div>').join('');
}

function saveGame() {
  const data = { version: 1, timeOfDay: state.timeOfDay, agents: state.agents.map(a => a.toJSON()), activityLog: state.activityLog.slice(0, 20), settings: state.settings };
  localStorage.setItem('moopy_playground_save', JSON.stringify(data));
  addActivity('World saved.');
  $('status-text').textContent = 'Game saved successfully!';
}

function loadGame() {
  const raw = localStorage.getItem('moopy_playground_save');
  if (!raw) { alert('No saved world found. Starting new instead.'); startNewGame(); return; }
  try {
    const data = JSON.parse(raw);
    mainMenu.classList.add('hidden'); loading.classList.remove('hidden');
    setTimeout(() => {
      for (const a of state.agents) { if (a.mesh) state.scene.remove(a.mesh); }
      state.agents = [];
      for (const ad of data.agents) {
        const agent = Agent.fromJSON(ad, THREE);
        const mesh = createCharacterMesh(agent);
        mesh.position.set(agent.position.x, 0, agent.position.z);
        state.scene.add(mesh); state.agents.push(agent);
      }
      state.timeOfDay = data.timeOfDay || 0.3;
      state.activityLog = data.activityLog || [];
      if (data.settings) Object.assign(state.settings, data.settings);
      state.isPlaying = true;
      loading.classList.add('hidden'); gameUI.classList.remove('hidden');
      addActivity('Welcome back. The AIs remember you.');
    }, 300);
  } catch (err) { console.error(err); alert('Failed to load save.'); startNewGame(); }
}

function onResize() {
  state.camera.aspect = window.innerWidth / window.innerHeight;
  state.camera.updateProjectionMatrix();
  state.renderer.setSize(window.innerWidth, window.innerHeight);
}

state.addActivity = addActivity;
init().then(() => { animate(); });
