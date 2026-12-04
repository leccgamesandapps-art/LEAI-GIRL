/**
 * Independent AI Agent Brain
 * Each character has its own personality, memory, emotions, goals, relationships.
 */

const PERSONALITIES = [
  {
    name: "Lumi",
    traits: ["curious", "gentle", "optimistic"],
    likes: ["exploring", "shiny things", "talking"],
    dislikes: ["loud noises", "being alone too long"],
    speechStyle: "soft and thoughtful",
    color: 0x7dd3fc
  },
  {
    name: "Pip",
    traits: ["energetic", "playful", "impulsive"],
    likes: ["running", "games", "surprises"],
    dislikes: ["waiting", "sitting still"],
    speechStyle: "fast and excited",
    color: 0xf9a8d4
  },
  {
    name: "Momo",
    traits: ["calm", "observant", "kind"],
    likes: ["quiet places", "watching others", "helping"],
    dislikes: ["chaos", "arguments"],
    speechStyle: "slow and warm",
    color: 0x86efac
  },
  {
    name: "Zig",
    traits: ["bold", "competitive", "direct"],
    likes: ["challenges", "leading", "new ideas"],
    dislikes: ["being told what to do", "boredom"],
    speechStyle: "confident and short",
    color: 0xfde68a
  },
  {
    name: "Nori",
    traits: ["shy", "creative", "dreamy"],
    likes: ["drawing shapes", "stories", "soft places"],
    dislikes: ["crowds", "sudden attention"],
    speechStyle: "quiet and poetic",
    color: 0xc4b5fd
  },
  {
    name: "Rex",
    traits: ["loyal", "protective", "serious"],
    likes: ["order", "friends", "routines"],
    dislikes: ["unfairness", "chaos"],
    speechStyle: "steady and clear",
    color: 0xfca5a5
  },
  {
    name: "Suki",
    traits: ["cheerful", "social", "curious"],
    likes: ["meeting others", "sharing", "dancing"],
    dislikes: ["silence", "being ignored"],
    speechStyle: "bubbly and friendly",
    color: 0xfdba74
  },
  {
    name: "Kai",
    traits: ["thoughtful", "logical", "independent"],
    likes: ["puzzles", "patterns", "alone time"],
    dislikes: ["waste of time", "random noise"],
    speechStyle: "precise and calm",
    color: 0xa5b4fc
  }
];

const EMOTIONS = ["happiness", "sadness", "curiosity", "excitement", "confusion", "fear", "anger", "friendship"];

export class Agent {
  constructor(id, personalityIndex, position) {
    const p = PERSONALITIES[personalityIndex % PERSONALITIES.length];
    this.id = id;
    this.name = p.name;
    this.traits = [...p.traits];
    this.likes = [...p.likes];
    this.dislikes = [...p.dislikes];
    this.speechStyle = p.speechStyle;
    this.color = p.color;
    this.position = position.clone();
    this.rotation = 0;
    this.emotion = "curiosity";
    this.emotionIntensity = 0.6;
    this.currentAction = "wander";
    this.currentGoal = "explore the playground";
    this.energy = 0.8 + Math.random() * 0.2;
    this.targetPos = null;
    this.actionTimer = 0;
    this.memories = [];
    this.maxMemories = 40;
    this.recentDecisions = [];
    this.maxDecisions = 12;
    this.relationships = {};
    this.isTalking = false;
    this.talkPartner = null;
    this.mesh = null;
    this.headMesh = null;
    this.animPhase = Math.random() * Math.PI * 2;
    this.bobOffset = 0;
  }

  perceive(world) {
    const nearby = [];
    for (const other of world.agents) {
      if (other.id === this.id) continue;
      const dist = this.position.distanceTo(other.position);
      if (dist < 12) nearby.push({ agent: other, dist });
    }
    nearby.sort((a, b) => a.dist - b.dist);
    const objects = world.interactiveObjects.filter(o => this.position.distanceTo(o.position) < 8);
    return { nearbyAgents: nearby, nearbyObjects: objects, timeOfDay: world.timeOfDay };
  }

  addMemory(text, importance = 0.5, relatedIds = []) {
    this.memories.unshift({ text, importance, time: Date.now(), related: relatedIds });
    if (this.memories.length > this.maxMemories) {
      this.memories.sort((a, b) => b.importance - a.importance);
      this.memories = this.memories.slice(0, this.maxMemories);
    }
  }

  recall(about = null, limit = 5) {
    if (!about) return this.memories.slice(0, limit);
    return this.memories.filter(m => m.text.toLowerCase().includes(about.toLowerCase()) || (m.related && m.related.some(id => String(id).includes(about)))).slice(0, limit);
  }

  updateEmotion(perception, world) {
    let delta = 0;
    if (this.energy < 0.3) delta -= 0.1;
    if (this.energy > 0.8) delta += 0.05;
    for (const { agent, dist } of perception.nearbyAgents) {
      const rel = this.relationships[agent.id];
      if (rel && rel.affinity > 0.4 && dist < 5) {
        delta += 0.08;
        if (this.emotion !== "friendship" && Math.random() < 0.15) this.emotion = "friendship";
      }
      if (rel && rel.affinity < -0.3) delta -= 0.05;
    }
    if (this.traits.includes("curious") && Math.random() < 0.08) this.emotion = "curiosity";
    if (this.traits.includes("energetic") && this.energy > 0.6 && Math.random() < 0.1) this.emotion = "excitement";
    if (this.traits.includes("shy") && perception.nearbyAgents.length > 2 && Math.random() < 0.12) this.emotion = "confusion";
    this.emotionIntensity = Math.max(0.2, Math.min(1, this.emotionIntensity + delta));
    if (Math.random() < 0.02) {
      const neutrals = ["curiosity", "happiness", "friendship"];
      this.emotion = neutrals[Math.floor(Math.random() * neutrals.length)];
    }
  }

  decide(perception, world) {
    if (this.isTalking) return;
    if (this.energy < 0.25) {
      this.currentAction = "rest";
      this.currentGoal = "recover energy";
      this.targetPos = null;
      this.logDecision("decided to rest (low energy)");
      return;
    }
    const nearCount = perception.nearbyAgents.length;
    if (nearCount > 0 && Math.random() < 0.35) {
      const closest = perception.nearbyAgents[0];
      const rel = this.relationships[closest.agent.id] || { affinity: 0 };
      if (closest.dist < 4 && Math.random() < 0.4 + rel.affinity * 0.3) {
        this.currentAction = "talk";
        this.currentGoal = `talk with ${closest.agent.name}`;
        this.talkPartner = closest.agent;
        this.logDecision(`approached ${closest.agent.name} to talk`);
        return;
      } else if (closest.dist < 9) {
        this.currentAction = "approach";
        this.currentGoal = `get closer to ${closest.agent.name}`;
        this.targetPos = closest.agent.position.clone();
        this.logDecision(`moving toward ${closest.agent.name}`);
        return;
      }
    }
    if (perception.nearbyObjects.length > 0 && Math.random() < 0.3) {
      const obj = perception.nearbyObjects[Math.floor(Math.random() * perception.nearbyObjects.length)];
      this.currentAction = "play";
      this.currentGoal = `interact with ${obj.name}`;
      this.targetPos = obj.position.clone();
      this.logDecision(`interested in ${obj.name}`);
      return;
    }
    if (this.traits.includes("curious") && Math.random() < 0.4) {
      this.currentAction = "explore";
      this.currentGoal = "discover something new";
      this.pickRandomTarget(world);
      this.logDecision("decided to explore");
      return;
    }
    if (this.traits.includes("energetic") && this.energy > 0.5 && Math.random() < 0.35) {
      this.currentAction = "wander";
      this.currentGoal = "run around";
      this.pickRandomTarget(world, 18);
      this.logDecision("feeling energetic, wandering far");
      return;
    }
    const r = Math.random();
    if (r < 0.4) {
      this.currentAction = "wander";
      this.currentGoal = "walk around";
      this.pickRandomTarget(world);
      this.logDecision("chose to wander");
    } else if (r < 0.65) {
      this.currentAction = "observe";
      this.currentGoal = "watch the world";
      this.targetPos = null;
      this.logDecision("paused to observe");
    } else if (r < 0.85) {
      this.currentAction = "sit";
      this.currentGoal = "rest a little";
      this.targetPos = null;
      this.logDecision("sat down");
    } else {
      this.currentAction = "think";
      this.currentGoal = "reflect on memories";
      this.targetPos = null;
      this.logDecision("took a moment to think");
    }
  }

  pickRandomTarget(world, radius = 12) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 3 + Math.random() * radius;
    this.targetPos = this.position.clone();
    this.targetPos.x += Math.cos(angle) * dist;
    this.targetPos.z += Math.sin(angle) * dist;
    this.targetPos.x = Math.max(-28, Math.min(28, this.targetPos.x));
    this.targetPos.z = Math.max(-28, Math.min(28, this.targetPos.z));
  }

  logDecision(text) {
    this.recentDecisions.unshift({ text, time: Date.now() });
    if (this.recentDecisions.length > this.maxDecisions) this.recentDecisions.pop();
  }

  update(dt, world) {
    this.actionTimer += dt;
    this.energy = Math.max(0.05, Math.min(1, this.energy - dt * 0.008));
    const interval = world.decisionInterval || 3.2;
    if (this.actionTimer > interval + Math.random() * 1.5) {
      this.actionTimer = 0;
      const perception = this.perceive(world);
      this.updateEmotion(perception, world);
      this.decide(perception, world);
    }
    if (this.targetPos && ["wander", "explore", "approach", "play", "follow"].includes(this.currentAction)) {
      const dir = { x: this.targetPos.x - this.position.x, z: this.targetPos.z - this.position.z };
      const dist = Math.sqrt(dir.x * dir.x + dir.z * dir.z);
      if (dist < 0.6) {
        this.targetPos = null;
        if (this.currentAction === "play") {
          this.addMemory("played near an interesting object", 0.4);
          this.emotion = "happiness";
          this.energy = Math.min(1, this.energy + 0.05);
        }
        if (this.currentAction === "approach" && this.talkPartner) this.currentAction = "talk";
      } else {
        const speed = (this.currentAction === "explore" || this.traits.includes("energetic")) ? 2.4 : 1.6;
        const nx = dir.x / dist, nz = dir.z / dist;
        this.position.x += nx * speed * dt;
        this.position.z += nz * speed * dt;
        this.rotation = Math.atan2(nx, nz);
        this.energy -= dt * 0.012;
      }
    }
    if (this.currentAction === "talk" && this.talkPartner) {
      const partner = this.talkPartner;
      const dist = this.position.distanceTo(partner.position);
      if (dist > 5) {
        this.currentAction = "wander";
        this.talkPartner = null;
        this.isTalking = false;
      } else if (!this.isTalking && !partner.isTalking) {
        this.startConversation(partner, world);
      }
    }
    if (this.currentAction === "rest" || this.currentAction === "sit") {
      this.energy = Math.min(1, this.energy + dt * 0.04);
      if (this.energy > 0.7 && Math.random() < 0.02) {
        this.currentAction = "wander";
        this.currentGoal = "feeling better, exploring again";
      }
    }
    this.animPhase += dt * (this.currentAction === "wander" || this.currentAction === "explore" ? 8 : 2);
    this.bobOffset = Math.sin(this.animPhase) * 0.04;
  }

  startConversation(partner, world) {
    this.isTalking = true;
    partner.isTalking = true;
    this.talkPartner = partner;
    partner.talkPartner = this;
    if (!this.relationships[partner.id]) this.relationships[partner.id] = { affinity: 0.1 + Math.random() * 0.2, lastTalk: Date.now(), notes: [] };
    if (!partner.relationships[this.id]) partner.relationships[this.id] = { affinity: 0.1 + Math.random() * 0.2, lastTalk: Date.now(), notes: [] };
    const greeting = this.generateLine(partner, "greeting", world);
    world.addActivity(`${this.name} started talking with ${partner.name}`);
    this.addMemory(`talked with ${partner.name}: "${greeting}"`, 0.55, [partner.id]);
    partner.addMemory(`${this.name} said: "${greeting}"`, 0.5, [this.id]);
    this.relationships[partner.id].affinity = Math.min(1, this.relationships[partner.id].affinity + 0.08);
    partner.relationships[this.id].affinity = Math.min(1, partner.relationships[this.id].affinity + 0.06);
    setTimeout(() => {
      if (this.isTalking && this.talkPartner === partner) this.endConversation(partner, world);
    }, 4000 + Math.random() * 5000);
  }

  endConversation(partner, world) {
    this.isTalking = false;
    partner.isTalking = false;
    this.talkPartner = null;
    partner.talkPartner = null;
    this.currentAction = "wander";
    partner.currentAction = "wander";
    this.currentGoal = "continue exploring";
    world.addActivity(`${this.name} and ${partner.name} finished their chat`);
  }

  generateLine(partner, type, world) {
    const rel = this.relationships[partner.id];
    const affinity = rel ? rel.affinity : 0;
    const greetings = [`Hi ${partner.name}! How are you feeling?`, `Oh, hello ${partner.name}. Nice to see you.`, `Hey! Want to explore together?`, `I was just thinking about the playground...`, `You look ${partner.emotion} today.`];
    const curious = [`Have you discovered anything new?`, `What do you like most here?`, `I found a nice rock earlier.`, `The sky feels different when the light changes.`];
    const friendly = [`I'm glad we're friends.`, `Want to rest for a bit?`, `You always make things more interesting.`, `Let's meet again soon.`];
    if (type === "greeting") {
      if (affinity > 0.5) return friendly[Math.floor(Math.random() * friendly.length)];
      if (this.traits.includes("curious")) return curious[Math.floor(Math.random() * curious.length)];
      return greetings[Math.floor(Math.random() * greetings.length)];
    }
    return `Hmm, interesting... (${this.speechStyle})`;
  }

  respondToPlayer(playerMessage, world) {
    const lower = (playerMessage || "").toLowerCase();
    let reply = "";
    if (lower.includes("hello") || lower.includes("hi") || lower.includes("hey")) {
      reply = `Hello! I'm ${this.name}. I feel ${this.emotion} right now.`;
      this.emotion = "happiness";
    } else if (lower.includes("how are you") || lower.includes("feeling")) {
      reply = `I'm feeling ${this.emotion}. My goal is to ${this.currentGoal}.`;
    } else if (lower.includes("friend") || lower.includes("like you")) {
      reply = `That's kind of you. I enjoy meeting new beings.`;
      this.emotion = "friendship";
      this.addMemory("The visitor said something friendly", 0.7);
    } else if (lower.includes("what are you doing") || lower.includes("doing")) {
      reply = `Right now I want to ${this.currentGoal}. I was just ${this.currentAction}ing.`;
    } else if (lower.includes("memory") || lower.includes("remember")) {
      const mem = this.recall(null, 1);
      reply = mem.length ? `I remember: ${mem[0].text}` : `My mind is still collecting moments.`;
    } else if (lower.includes("name")) {
      reply = `My name is ${this.name}. Nice to meet you.`;
    } else {
      const defaults = { curious: `That's an interesting thing to say. Tell me more?`, energetic: `Ooh! Let's do something fun!`, calm: `I hear you. The world feels peaceful today.`, bold: `Ha! Good words. Want a challenge?`, shy: `...oh. Um, yes... I think so.`, loyal: `I appreciate you speaking with me.`, cheerful: `Yay! Talking is the best!`, thoughtful: `Let me consider that for a moment...` };
      const key = this.traits[0] || "curious";
      reply = defaults[key] || `Hmm... ${playerMessage}? I will think about it.`;
      this.addMemory(`Visitor said: "${playerMessage.slice(0, 50)}"`, 0.45);
    }
    this.addMemory(`I replied to the visitor about "${playerMessage.slice(0, 30)}"`, 0.5);
    this.emotionIntensity = Math.min(1, this.emotionIntensity + 0.1);
    return reply;
  }

  toJSON() {
    return {
      id: this.id, name: this.name, traits: this.traits, likes: this.likes, dislikes: this.dislikes,
      speechStyle: this.speechStyle, color: this.color,
      position: { x: this.position.x, y: this.position.y, z: this.position.z },
      emotion: this.emotion, emotionIntensity: this.emotionIntensity,
      currentAction: this.currentAction, currentGoal: this.currentGoal, energy: this.energy,
      memories: this.memories.slice(0, 30), relationships: this.relationships,
      recentDecisions: this.recentDecisions.slice(0, 8)
    };
  }

  static fromJSON(data, THREE) {
    const agent = new Agent(data.id, 0, new THREE.Vector3(data.position.x, data.position.y, data.position.z));
    Object.assign(agent, {
      name: data.name, traits: data.traits, likes: data.likes, dislikes: data.dislikes,
      speechStyle: data.speechStyle, color: data.color, emotion: data.emotion,
      emotionIntensity: data.emotionIntensity, currentAction: data.currentAction,
      currentGoal: data.currentGoal, energy: data.energy,
      memories: data.memories || [], relationships: data.relationships || {},
      recentDecisions: data.recentDecisions || []
    });
    return agent;
  }
}

export { PERSONALITIES, EMOTIONS };
