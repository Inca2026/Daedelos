const peerScript = document.createElement("script");
peerScript.src = ["https://", "unpkg.com/", "peerjs@1.5.4/", "dist/", "peerjs.min.js"].join("");
document.head.appendChild(peerScript);

const iconScript = document.createElement("script");
iconScript.src = ["https://", "unpkg.com/", "lucide@latest/", "dist/umd/", "lucide.min.js"].join("");
iconScript.onload = () => window.lucide && window.lucide.createIcons();
document.head.appendChild(iconScript);

const zipScript = document.createElement("script");
zipScript.src = ["https://", "unpkg.com/", "jszip@3.10.1/", "dist/", "jszip.min.js"].join("");
document.head.appendChild(zipScript);

function refreshIcons() {
  if (window.lucide) window.lucide.createIcons();
}

let currentUser = null;
let myProfile = {};
let activeServer = null;
let activeChat = null;
let lastMessageSignature = "";
let friendsCache = [];
let roomsCache = [];
let serverBotsCache = [];
let serverEmojisCache = [];
let lastKnownMembers = [];
let pendingAvatarData = "";
let pendingBannerData = "";
let pendingChatMedia = "";
let peer = null;
let currentCall = null;
let localStream = null;
let incomingCallObj = null;

const PEER_PREFIX = "daedelos-v1-";
const DEFAULT_AVATAR = "data:image/svg+xml;utf8,<svg xmlns='http://w3.org' width='100' height='100'><rect width='100' height='100' fill='%23e11d48'/></svg>";

function compressImageFile(file, maxWidth, maxHeight) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let w = img.width;
        let h = img.height;
        if (w > maxWidth || h > maxHeight) {
          const ratio = Math.min(maxWidth / w, maxHeight / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/png", 0.85));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function handleAuth(action) {
  const username = document.getElementById("auth-username").value.trim().toLowerCase();
  const password = document.getElementById("auth-password").value;
  if (!username || !password) return (document.getElementById("auth-error").textContent = "Fill in all fields.");

  const res = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, username, password }),
  });
  const data = await res.json();
  if (!res.ok) return (document.getElementById("auth-error").textContent = data.error || "Auth failed");

  currentUser = data.username;
  startApp();
}

document.getElementById("btn-login").onclick = () => handleAuth("login");
document.getElementById("btn-register").onclick = () => handleAuth("register");
document.getElementById("btn-logout").onclick = () => location.reload();

async function startApp() {
  document.getElementById("auth-screen").classList.add("hidden");
  document.getElementById("app-screen").classList.remove("hidden");
  refreshIcons();

  initPeer();
  await loadMyProfile();
  await refreshSidebar();

  setInterval(async () => {
    await refreshSidebar();
    if (activeServer) {
      await loadServerChannels(activeServer.id);
      await loadServerMembers(activeServer.id);
      await loadServerEmojis(activeServer.id);
    }
    if (activeChat) await loadMessages(false);
  }, 2500);
}

async function loadMyProfile() {
  const res = await fetch(`/api?action=profile&username=${currentUser}`);
  const data = await res.json();
  myProfile = data.user || { username: currentUser, display_name: currentUser };

  document.getElementById("my-display-name").textContent = myProfile.display_name || currentUser;
  document.getElementById("my-username-tag").textContent = `@${currentUser}`;
  document.getElementById("my-avatar-thumb").src = myProfile.avatar_url || DEFAULT_AVATAR;
}
document.getElementById("btn-home-dms").onclick = () => {
  activeServer = null;
  serverEmojisCache = [];
  lastKnownMembers = [];
  document.getElementById("btn-home-dms").classList.add("active");
  document.getElementById("sidebar-title").textContent = "DAEDELOS";
  document.getElementById("home-sidebar-view").classList.remove("hidden");
  document.getElementById("server-sidebar-view").classList.add("hidden");
  document.getElementById("btn-server-settings").classList.add("hidden");
  document.getElementById("btn-server-invite").classList.add("hidden");
  document.getElementById("btn-toggle-members").classList.add("hidden");
  document.getElementById("members-drawer").classList.add("hidden");
  refreshSidebar();
};

async function refreshSidebar() {
  const [fRes, rRes] = await Promise.all([
    fetch(`/api?action=friends&me=${currentUser}`),
    fetch(`/api?action=rooms&me=${currentUser}`),
  ]);
  const fData = await fRes.json();
  const rData = await rRes.json();

  const allLinks = fData.friends || [];
  roomsCache = rData.rooms || [];

  if (activeServer) {
    const updated = roomsCache.find((r) => r.id === activeServer.id);
    if (updated) {
      activeServer = updated;
      document.getElementById("sidebar-title").textContent = updated.name;
    } else {
      document.getElementById("btn-home-dms").click();
      return;
    }
  }

  const incoming = allLinks.filter((f) => f.receiver === currentUser && f.status === "pending");
  const pendingSec = document.getElementById("pending-section");
  const pendingList = document.getElementById("pending-list");
  pendingList.innerHTML = "";

  if (incoming.length > 0) {
    pendingSec.classList.remove("hidden");
    incoming.forEach((req) => {
      const li = document.createElement("li");
      li.innerHTML = `<span>@${req.sender}</span>
        <span class="req-actions">
          <button class="btn-primary" onclick="respondFriend(${req.id}, true)">✓</button>
          <button class="btn-danger" onclick="respondFriend(${req.id}, false)">✕</button>
        </span>`;
      pendingList.appendChild(li);
    });
  } else {
    pendingSec.classList.add("hidden");
  }

  friendsCache = allLinks
    .filter((f) => f.status === "accepted")
    .map((f) => (f.sender === currentUser ? f.receiver : f.sender));

  const friendList = document.getElementById("friend-list");
  friendList.innerHTML = "";
  friendsCache.forEach((friend) => {
    const li = document.createElement("li");
    li.textContent = `@${friend}`;
    if (activeChat?.type === "dm" && activeChat.target === friend) li.classList.add("active");
    li.onclick = () => openDM(friend);
    friendList.appendChild(li);
  });

  const groupList = document.getElementById("group-list");
  const serverList = document.getElementById("server-list");
  groupList.innerHTML = "";
  serverList.innerHTML = "";

  roomsCache.forEach((room) => {
    if (room.type === "group") {
      const li = document.createElement("li");
      li.textContent = `# ${room.name}`;
      if (activeChat?.type === "group" && activeChat.room.id === room.id) li.classList.add("active");
      li.onclick = () => openGroup(room);
      groupList.appendChild(li);
    } else {
      const btn = document.createElement("button");
      btn.className = "rail-icon";
      btn.title = room.name;
      btn.innerHTML = `${room.name.slice(0, 2).toUpperCase()}<span class="rail-pill"></span>`;
      if (activeServer?.id === room.id) btn.classList.add("active");
      btn.onclick = () => openServer(room);
      serverList.appendChild(btn);
    }
  });
}

async function openServer(room) {
  activeServer = room;
  lastKnownMembers = [];
  const isOwner = room.owner === currentUser;

  document.getElementById("btn-home-dms").classList.remove("active");
  document.getElementById("sidebar-title").textContent = room.name;
  document.getElementById("home-sidebar-view").classList.add("hidden");
  document.getElementById("server-sidebar-view").classList.remove("hidden");
  document.getElementById("btn-server-invite").classList.remove("hidden");
  document.getElementById("btn-toggle-members").classList.remove("hidden");
  document.getElementById("members-drawer").classList.remove("hidden");

  document.getElementById("btn-server-settings").classList.toggle("hidden", !isOwner);
  document.getElementById("btn-add-text-room").classList.toggle("hidden", !isOwner);
  document.getElementById("btn-add-voice-room").classList.toggle("hidden", !isOwner);

  refreshIcons();
  refreshSidebar();
  await loadServerBots(room.id);
  await loadServerEmojis(room.id);
  await loadServerChannels(room.id);
  await loadServerMembers(room.id);
}

async function loadServerChannels(roomId) {
  const res = await fetch(`/api?action=channels&roomId=${roomId}`);
  const data = await res.json();
  const channels = data.channels || [];

  const textList = document.getElementById("server-text-channels");
  const voiceList = document.getElementById("server-voice-channels");
  textList.innerHTML = "";
  voiceList.innerHTML = "";

  channels.forEach((ch) => {
    const li = document.createElement("li");
    const isVoice = ch.kind === "voice";
    li.className = "channel-item";
    li.innerHTML = `<i data-lucide="${isVoice ? "volume-2" : "hash"}"></i><span>${ch.name}</span>`;
    if (activeChat?.type === "channel" && activeChat.channel.id === ch.id) li.classList.add("active");
    li.onclick = () => selectServerChannel(activeServer, ch);
    (isVoice ? voiceList : textList).appendChild(li);
  });

  refreshIcons();
  if (channels.length > 0 && (!activeChat || activeChat.room?.id !== roomId)) {
    selectServerChannel(activeServer, channels[0]);
  }
}

function selectServerChannel(room, channel) {
  activeChat = { type: "channel", room, channel };
  lastMessageSignature = "";
  const isVoice = channel.kind === "voice";
  document.getElementById("chat-with-title").textContent = channel.name;
  document.getElementById("header-icon-wrap").innerHTML = `<i data-lucide="${isVoice ? "volume-2" : "hash"}" class="muted-icon"></i>`;
  document.getElementById("message-form").classList.remove("hidden");
  document.getElementById("btn-view-profile").classList.add("hidden");
  document.getElementById("call-controls").classList.remove("hidden");

  refreshIcons();
  loadServerChannels(room.id);
  loadMessages(true);
  if (isVoice) startCall(true);
}

async function loadServerMembers(roomId) {
  const res = await fetch(`/api?action=room_members&roomId=${roomId}`);
  const data = await res.json();
  const members = data.members || [];
  const bots = data.bots || [];

  if (lastKnownMembers.length > 0) {
    const joined = members.filter((m) => !lastKnownMembers.includes(m.username));
    for (const j of joined) await runServerBots("onMemberJoin", { user: j.username });
  }
  lastKnownMembers = members.map((m) => m.username);

  const list = document.getElementById("server-member-list");
  list.innerHTML = "";

  members.forEach((m) => {
    const li = document.createElement("li");
    li.className = "member-item";
    li.onclick = () => openProfileModal(m.username);
    li.innerHTML = `
      <img src="${m.avatar_url || DEFAULT_AVATAR}" alt="" />
      <span class="member-name">${m.display_name || m.username}</span>
      ${m.username === data.owner ? '<span class="owner-crown">OWNER</span>' : ""}
    `;
    list.appendChild(li);
  });

  bots.forEach((b) => {
    const li = document.createElement("li");
    li.className = "member-item";
    li.innerHTML = `
      <img src="${b.avatar_url || DEFAULT_AVATAR}" alt="" />
      <span class="member-name">${b.display_name || b.username}</span>
      <span class="bot-badge">${b.tag || "BOT"}</span>
    `;
    list.appendChild(li);
  });
}
// --- SERVER SETTINGS HUB (GENERAL, ROOMS, EMOJIS, BOTS) ---
document.getElementById("btn-server-settings")?.addEventListener("click", async () => {
  if (!activeServer || activeServer.owner !== currentUser) return;
  document.getElementById("settings-server-name").value = activeServer.name;
  await loadServerChannels(activeServer.id);
  await loadServerEmojis(activeServer.id);
  await loadServerBots(activeServer.id);
  document.getElementById("server-settings-modal").classList.remove("hidden");
  refreshIcons();
});

document.getElementById("btn-close-server-settings")?.addEventListener("click", () => {
  document.getElementById("server-settings-modal").classList.add("hidden");
});

// Tab switching inside Server Settings
document.querySelectorAll(".settings-tab").forEach((tab) => {
  tab.onclick = () => {
    document.querySelectorAll(".settings-tab").forEach((t) => t.classList.remove("active"));
    document.querySelectorAll(".settings-pane").forEach((p) => p.classList.add("hidden"));
    tab.classList.add("active");
    document.getElementById(tab.dataset.target).classList.remove("hidden");
  };
});

document.getElementById("btn-save-server-name")?.addEventListener("click", async () => {
  if (!activeServer) return;
  const newName = document.getElementById("settings-server-name").value.trim();
  if (!newName) return;
  await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "server_command",
      sender: currentUser,
      roomId: activeServer.id,
      command: `/rename ${newName}`,
    }),
  });
  await refreshSidebar();
});

window.renameServerChannel = async (channelId) => {
  if (!activeServer) return;
  const name = document.getElementById(`rename-ch-${channelId}`).value.trim();
  if (!name) return;
  await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "rename_channel", roomId: activeServer.id, username: currentUser, channelId, name }),
  });
  await loadServerChannels(activeServer.id);
};

window.deleteServerChannel = async (channelId) => {
  if (!activeServer) return;
  await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "delete_channel", roomId: activeServer.id, username: currentUser, channelId }),
  });
  if (activeChat?.channel?.id === channelId) activeChat = null;
  await loadServerChannels(activeServer.id);
};

// --- CUSTOM SERVER EMOJIS & MEDIA ATTACHMENTS ---
async function loadServerEmojis(roomId) {
  const res = await fetch(`/api?action=emojis&roomId=${roomId}`);
  const data = await res.json();
  serverEmojisCache = data.emojis || [];
  renderEmojiGrids();
}

function renderEmojiGrids() {
  const pickerGrid = document.getElementById("server-emoji-grid");
  const manageGrid = document.getElementById("manage-emoji-grid");
  if (pickerGrid) pickerGrid.innerHTML = "";
  if (manageGrid) manageGrid.innerHTML = "";

  if (serverEmojisCache.length === 0 && pickerGrid) {
    pickerGrid.innerHTML = `<p class="muted" style="grid-column:1/-1;text-align:center;">No custom server emojis yet.</p>`;
  }

  serverEmojisCache.forEach((em) => {
    if (pickerGrid) {
      const tile = document.createElement("div");
      tile.className = "emoji-tile";
      tile.innerHTML = `<img src="${em.image_url}" alt=":${em.name}:" /><span>:${em.name}:</span>`;
      tile.onclick = () => {
        const input = document.getElementById("message-input");
        input.value += ` :${em.name}: `;
        document.getElementById("picker-popup").classList.add("hidden");
        input.focus();
      };
      pickerGrid.appendChild(tile);
    }
    if (manageGrid) {
      const tile = document.createElement("div");
      tile.className = "emoji-tile";
      tile.innerHTML = `<img src="${em.image_url}" alt=":${em.name}:" /><span>:${em.name}:</span>`;
      manageGrid.appendChild(tile);
    }
  });
}

document.getElementById("upload-emoji-file")?.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  const rawName = document.getElementById("new-emoji-name").value.trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
  const status = document.getElementById("emoji-upload-status");
  if (!file || !activeServer) return;
  if (!rawName) return (status.textContent = "Enter an emoji shortcode name first!");

  const dataUrl = await compressImageFile(file, 64, 64);
  const res = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "add_emoji", roomId: activeServer.id, username: currentUser, name: rawName, imageUrl: dataUrl }),
  });
  status.textContent = res.ok ? `Added :${rawName}:!` : "Failed to save emoji.";
  document.getElementById("new-emoji-name").value = "";
  await loadServerEmojis(activeServer.id);
  lastMessageSignature = "";
  if (activeChat) loadMessages(true);
});

// Server Emoji Picker Toggle (GIFs removed)
const pickerPopup = document.getElementById("picker-popup");
document.getElementById("btn-toggle-picker").onclick = () => {
  pickerPopup.classList.toggle("hidden");
  renderEmojiGrids();
};

// Chat Media File Attachment
document.getElementById("chat-media-input").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.type.startsWith("image/")) {
    pendingChatMedia = await compressImageFile(file, 480, 480);
  } else {
    pendingChatMedia = await new Promise((res) => {
      const r = new FileReader();
      r.onload = (ev) => res(ev.target.result);
      r.readAsDataURL(file);
    });
  }
  document.getElementById("media-preview-name").textContent = `Attached: ${file.name}`;
  document.getElementById("media-preview-bar").classList.remove("hidden");
};

document.getElementById("btn-clear-media").onclick = () => {
  pendingChatMedia = "";
  document.getElementById("media-preview-bar").classList.add("hidden");
};
// --- SERVER BOTS (.ZIP UPLOAD, EXAMPLE DOWNLOAD & RUNTIME) ---
async function loadServerBots(roomId) {
  const res = await fetch(`/api?action=bots&roomId=${roomId}`);
  const data = await res.json();
  serverBotsCache = data.bots || [];

  const list = document.getElementById("installed-bot-list");
  if (!list) return;
  list.innerHTML = "";
  serverBotsCache.forEach((b) => {
    const li = document.createElement("li");
    li.className = "member-item";
    li.innerHTML = `
      <img src="${b.avatar_url || DEFAULT_AVATAR}" alt="" />
      <span class="member-name">${b.display_name} (@${b.username})</span>
      <span class="bot-badge">${b.tag}</span>
      <button class="btn-danger btn-xs" onclick="removeBot(${b.id})">✕</button>
    `;
    list.appendChild(li);
  });
}

window.removeBot = async (botId) => {
  await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "delete_bot", botId }),
  });
  if (activeServer) {
    await loadServerBots(activeServer.id);
    await loadServerMembers(activeServer.id);
  }
};

document.getElementById("upload-bot-zip")?.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  const status = document.getElementById("bot-upload-status");
  if (!file || !activeServer) return;

  try {
    const zip = await window.JSZip.loadAsync(file);
    const manifestFile = zip.file("manifest.json");
    const codeFile = zip.file("bot.js");
    if (!manifestFile || !codeFile) return (status.textContent = "Zip must contain manifest.json and bot.js!");

    const manifest = JSON.parse(await manifestFile.async("string"));
    const code = await codeFile.async("string");
    let avatarData = manifest.avatar_url || "";
    const avatarName = manifest.avatar || "avatar.png";
    if (zip.file(avatarName)) {
      const b64 = await zip.file(avatarName).async("base64");
      avatarData = `data:image/png;base64,${b64}`;
    }

    const extraFiles = {};
    for (const [path, entry] of Object.entries(zip.files)) {
      if (!entry.dir && path !== "manifest.json" && path !== "bot.js" && path !== avatarName) {
        extraFiles[path] = await entry.async("string");
      }
    }

    const res = await fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "upload_bot",
        roomId: activeServer.id,
        username: currentUser,
        botUsername: (manifest.username || "daedelos-bot").toLowerCase().replace(/[^a-z0-9_-]/g, ""),
        displayName: manifest.display_name || manifest.username || "Daedelos Bot",
        tag: manifest.tag || "BOT",
        avatarUrl: avatarData,
        code,
        extraFiles: JSON.stringify(extraFiles),
      }),
    });

    status.textContent = res.ok ? `Bot "${manifest.display_name}" installed!` : "Failed to upload bot.";
    await loadServerBots(activeServer.id);
    await loadServerMembers(activeServer.id);
  } catch (err) {
    status.textContent = "Invalid zip package: " + err.message;
  }
});

document.getElementById("btn-download-example-bot")?.addEventListener("click", async () => {
  const zip = new window.JSZip();
  zip.file(
    "manifest.json",
    JSON.stringify(
      {
        username: "crimson_guard",
        display_name: "Crimson Guard",
        tag: "MOD BOT",
        commands: [
          { command: "!roll", description: "Roll a random number from 1 to 100" },
          { command: "!coin", description: "Flip a coin (Heads or Tails)" },
          { command: "!serverinfo", description: "Display server owner and member count" }
        ]
      },
      null,
      2
    )
  );
  zip.file("bot.js", `module.exports = {
  onMemberJoin(api) {
    api.embed({ title: "Welcome to " + api.server.name + "!", description: "Glad to have @" + api.user + " here. Type /commands to see all commands!" });
  },
  onMessage(api) {
    const msg = api.content.toLowerCase();
    if (msg === "!roll") {
      api.send("@" + api.sender + " rolled **" + (Math.floor(Math.random() * 100) + 1) + "**!");
    } else if (msg === "!coin") {
      api.send("@" + api.sender + " flipped **" + (Math.random() > 0.5 ? "HEADS" : "TAILS") + "**!");
    } else if (msg === "!serverinfo") {
      api.embed({ title: api.server.name, fields: [{ name: "Owner", value: "@" + api.server.owner }, { name: "Members", value: String(api.server.members.split(",").length) }] });
    }
  }
};`);

  const blob = await zip.generateAsync({ type: "blob" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "daedelos-example-bot.zip";
  a.click();
});

async function runServerBots(eventName, payload) {
  if (!activeServer) return;
  if (serverBotsCache.length === 0) await loadServerBots(activeServer.id);

  for (const bot of serverBotsCache) {
    try {
      const mod = { exports: {} };
      new Function("module", "exports", bot.code)(mod, mod.exports);
      const handler = mod.exports[eventName];
      if (typeof handler !== "function") continue;

      const api = {
        ...payload,
        server: activeServer,
        channel: activeChat?.channel || null,
        files: JSON.parse(bot.extra_files || "{}"),
        send: async (text) => {
          await fetch("/api", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "send",
              sender: bot.display_name,
              roomId: activeServer.id,
              channelId: activeChat?.channel?.id || null,
              content: String(text),
              botTag: bot.tag,
              botAvatar: bot.avatar_url,
            }),
          });
          await loadMessages(true);
        },
        embed: async (embedObj) => {
          await fetch("/api", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "send",
              sender: bot.display_name,
              roomId: activeServer.id,
              channelId: activeChat?.channel?.id || null,
              content: "",
              botTag: bot.tag,
              botAvatar: bot.avatar_url,
              embedJson: JSON.stringify(embedObj),
            }),
          });
          await loadMessages(true);
        },
      };
      await handler(api);
    } catch (err) {
      console.error(`Bot [${bot.username}] error:`, err);
    }
  }
}
const openRoomModal = () => document.getElementById("room-modal").classList.remove("hidden");
document.getElementById("btn-open-room-modal").onclick = openRoomModal;
document.getElementById("btn-open-room-modal-top").onclick = openRoomModal;
document.getElementById("btn-close-room").onclick = () => document.getElementById("room-modal").classList.add("hidden");

document.getElementById("btn-create-room").onclick = async () => {
  const type = document.getElementById("room-type").value;
  const name = document.getElementById("room-name").value.trim();
  const membersRaw = document.getElementById("room-members").value;
  if (!name) return;

  const members = membersRaw.split(",").map((m) => m.trim().toLowerCase().replace(/^@/, "")).filter(Boolean);
  await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "create_room", type, name, owner: currentUser, members }),
  });

  document.getElementById("room-name").value = "";
  document.getElementById("room-members").value = "";
  document.getElementById("room-modal").classList.add("hidden");
  refreshSidebar();
};

window.openChannelModal = (kind = "text") => {
  if (!activeServer || activeServer.owner !== currentUser) return;
  document.getElementById("channel-kind").value = kind;
  document.getElementById("channel-modal").classList.remove("hidden");
};
document.getElementById("btn-close-channel").onclick = () => document.getElementById("channel-modal").classList.add("hidden");

document.getElementById("btn-create-channel").onclick = async () => {
  if (!activeServer) return;
  const kind = document.getElementById("channel-kind").value;
  const name = document.getElementById("channel-name").value.trim();
  if (!name) return;

  await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "create_channel", roomId: activeServer.id, username: currentUser, name, kind }),
  });
  document.getElementById("channel-name").value = "";
  document.getElementById("channel-modal").classList.add("hidden");
  loadServerChannels(activeServer.id);
};

const openInviteModal = () => document.getElementById("invite-modal").classList.remove("hidden");
document.getElementById("btn-server-invite").onclick = openInviteModal;
document.getElementById("btn-drawer-invite").onclick = openInviteModal;
document.getElementById("btn-close-invite").onclick = () => document.getElementById("invite-modal").classList.add("hidden");
document.getElementById("btn-toggle-members").onclick = () => document.getElementById("members-drawer").classList.toggle("hidden");

document.getElementById("btn-submit-invite").onclick = async () => {
  if (!activeServer) return;
  const invitee = document.getElementById("invite-username-input").value.trim().toLowerCase().replace(/^@/, "");
  const fb = document.getElementById("invite-feedback");
  if (!invitee) return;

  const res = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "invite_room", roomId: activeServer.id, invitee }),
  });
  const data = await res.json();
  fb.textContent = res.ok ? `Added @${invitee} to server!` : data.error;
  if (res.ok) {
    document.getElementById("invite-username-input").value = "";
    loadServerMembers(activeServer.id);
  }
};

document.getElementById("btn-send-friend").onclick = async () => {
  const input = document.getElementById("friend-search-input");
  const receiver = input.value.trim().toLowerCase().replace(/^@/, "");
  const hint = document.getElementById("friend-status-msg");
  if (!receiver) return;

  const res = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "friend_request", sender: currentUser, receiver }),
  });
  const data = await res.json();
  hint.textContent = res.ok ? `Request sent to @${receiver}!` : data.error;
  if (res.ok) input.value = "";
  setTimeout(() => (hint.textContent = ""), 3000);
};

window.respondFriend = async (id, accept) => {
  await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "friend_respond", id, accept }),
  });
  refreshSidebar();
};

function openDM(username) {
  activeChat = { type: "dm", target: username };
  lastMessageSignature = "";
  document.getElementById("chat-with-title").textContent = username;
  document.getElementById("header-icon-wrap").innerHTML = `<i data-lucide="at-sign" class="muted-icon"></i>`;
  document.getElementById("call-controls").classList.remove("hidden");
  document.getElementById("btn-view-profile").classList.remove("hidden");
  document.getElementById("message-form").classList.remove("hidden");
  refreshIcons();
  refreshSidebar();
  loadMessages(true);
}

function openGroup(room) {
  activeChat = { type: "group", room };
  lastMessageSignature = "";
  document.getElementById("chat-with-title").textContent = `${room.name} (${room.members})`;
  document.getElementById("header-icon-wrap").innerHTML = `<i data-lucide="users" class="muted-icon"></i>`;
  document.getElementById("call-controls").classList.remove("hidden");
  document.getElementById("btn-view-profile").classList.add("hidden");
  document.getElementById("message-form").classList.remove("hidden");
  refreshIcons();
  refreshSidebar();
  loadMessages(true);
}

async function openProfileModal(username) {
  const res = await fetch(`/api?action=profile&username=${username}`);
  const data = await res.json();
  const u = data.user || { username };

  pendingAvatarData = u.avatar_url || "";
  pendingBannerData = u.banner_url || "";

  document.getElementById("profile-view-display").textContent = u.display_name || u.username;
  document.getElementById("profile-view-user").textContent = `@${u.username}`;
  document.getElementById("profile-view-bio").textContent = u.bio || "No bio set yet.";
  document.getElementById("profile-avatar-preview").src = pendingAvatarData || DEFAULT_AVATAR;

  const bannerEl = document.getElementById("profile-banner-preview");
  bannerEl.style.backgroundImage = pendingBannerData ? `url('${pendingBannerData}')` : "";

  const editBox = document.getElementById("profile-edit-fields");
  if (username === currentUser) {
    editBox.classList.remove("hidden");
    document.getElementById("edit-display-name").value = u.display_name || "";
    document.getElementById("edit-bio").value = u.bio || "";
  } else {
    editBox.classList.add("hidden");
  }
  document.getElementById("profile-modal").classList.remove("hidden");
  refreshIcons();
}

document.getElementById("upload-avatar-file").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  pendingAvatarData = await compressImageFile(file, 200, 200);
  document.getElementById("profile-avatar-preview").src = pendingAvatarData;
};

document.getElementById("upload-banner-file").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  pendingBannerData = await compressImageFile(file, 600, 220);
  document.getElementById("profile-banner-preview").style.backgroundImage = `url('${pendingBannerData}')`;
};

document.getElementById("btn-open-profile").onclick = () => openProfileModal(currentUser);
document.getElementById("btn-dock-settings").onclick = () => openProfileModal(currentUser);
document.getElementById("btn-view-profile").onclick = () => {
  if (activeChat?.type === "dm") openProfileModal(activeChat.target);
};
document.getElementById("btn-close-profile").onclick = () =>
  document.getElementById("profile-modal").classList.add("hidden");

document.getElementById("btn-save-profile").onclick = async () => {
  await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "update_profile",
      username: currentUser,
      display_name: document.getElementById("edit-display-name").value.trim(),
      avatar_url: pendingAvatarData,
      banner_url: pendingBannerData,
      bio: document.getElementById("edit-bio").value.trim(),
    }),
  });
  await loadMyProfile();
  lastMessageSignature = "";
  if (activeChat) loadMessages(true);
  openProfileModal(currentUser);
};
function formatMessageHTML(text) {
  let html = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  html = html.replace(/(@[a-z0-9_]+)/gi, '<span class="mention-tag" onclick="openProfileModal(\'$1\'.slice(1))">$1</span>');
  html = html.replace(/:([a-z0-9_]+):/gi, (full, code) => {
    const found = serverEmojisCache.find((e) => e.name === code.toLowerCase());
    return found ? `<img class="inline-custom-emoji" src="${found.image_url}" title=":${found.name}:" alt=":${found.name}:" />` : full;
  });
  return html;
}

function renderMediaHTML(url) {
  if (!url) return "";
  if (url.startsWith("data:video/")) return `<video class="msg-media" src="${url}" controls></video>`;
  if (url.startsWith("data:audio/")) return `<audio src="${url}" controls style="margin-top:6px;"></audio>`;
  return `<img class="msg-media" src="${url}" alt="attachment" />`;
}

function renderEmbedHTML(embedStr) {
  if (!embedStr) return "";
  try {
    const emb = JSON.parse(embedStr);
    const fieldsHTML = (emb.fields || [])
      .map((f) => `<div class="bot-embed-field"><strong>${f.name}</strong><span>${f.value}</span></div>`)
      .join("");
    return `<div class="bot-embed">
      ${emb.title ? `<div class="bot-embed-title">${emb.title}</div>` : ""}
      ${emb.description ? `<div class="bot-embed-desc">${emb.description}</div>` : ""}
      ${fieldsHTML ? `<div class="bot-embed-fields">${fieldsHTML}</div>` : ""}
    </div>`;
  } catch {
    return "";
  }
}

function formatTimestamp(ts) {
  if (!ts) return "Today";
  const d = new Date(ts + "Z");
  return isNaN(d) ? ts : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function showSystemNotice(text, isHTML = false) {
  const feed = document.getElementById("message-feed");
  const div = document.createElement("div");
  div.className = "system-notice";
  if (isHTML) div.innerHTML = text;
  else div.textContent = text;
  feed.appendChild(div);
  feed.scrollTop = feed.scrollHeight;
}

async function loadMessages(forceRender = false) {
  if (!activeChat) return;
  let query = "";
  if (activeChat.type === "channel") query = `action=messages&channelId=${activeChat.channel.id}`;
  else if (activeChat.type === "group") query = `action=messages&roomId=${activeChat.room.id}`;
  else query = `action=messages&u1=${currentUser}&u2=${activeChat.target}`;

  const res = await fetch(`/api?${query}`);
  const data = await res.json();
  const msgs = data.messages || [];

  const signature = `${msgs.length}-${msgs[msgs.length - 1]?.id || 0}`;
  if (!forceRender && signature === lastMessageSignature) return;
  lastMessageSignature = signature;

  const feed = document.getElementById("message-feed");
  feed.innerHTML = "";

  msgs.forEach((m) => {
    const row = document.createElement("div");
    const isBot = Boolean(m.bot_tag);
    const isMe = !isBot && m.sender === currentUser;
    const mentionsMe = (m.content || "").toLowerCase().includes(`@${currentUser}`);
    const displayName = m.display_name || m.sender;
    const avatarSrc = isBot ? (m.bot_avatar || DEFAULT_AVATAR) : (m.avatar_url || DEFAULT_AVATAR);

    row.className = `msg-row ${mentionsMe && !isMe ? "mentioned-me" : ""}`;
    row.innerHTML = `
      <img class="msg-avatar" src="${avatarSrc}" ${!isBot ? `onclick="openProfileModal('${m.sender}')"` : ""} alt="" />
      <div class="msg-body">
        <div class="msg-header">
          <span class="msg-author ${isMe ? "is-me" : ""}" ${!isBot ? `onclick="openProfileModal('${m.sender}')"` : ""}>${displayName}</span>
          ${isBot ? `<span class="bot-badge">${m.bot_tag}</span>` : ""}
          <span class="msg-time">${isBot ? "" : `@${m.sender} • `}${formatTimestamp(m.created_at)}</span>
        </div>
        ${m.content ? `<div class="msg-text">${formatMessageHTML(m.content)}</div>` : ""}
        ${renderMediaHTML(m.media_url)}
        ${renderEmbedHTML(m.embed_json)}
      </div>`;
    feed.appendChild(row);
  });
  feed.scrollTop = feed.scrollHeight;
}
const msgInput = document.getElementById("message-input");
const mentionPopup = document.getElementById("mention-popup");

msgInput.addEventListener("input", () => {
  const val = msgInput.value;
  const match = val.match(/@([a-z0-9_]*)$/i);
  if (!match) return mentionPopup.classList.add("hidden");

  const query = match[1].toLowerCase();
  const pool = activeChat?.room
    ? activeChat.room.members.split(",").map((s) => s.trim())
    : [...friendsCache, currentUser];

  const matches = Array.from(new Set(pool)).filter((u) => u.startsWith(query));
  if (matches.length === 0) return mentionPopup.classList.add("hidden");

  mentionPopup.innerHTML = "";
  matches.forEach((u) => {
    const item = document.createElement("div");
    item.className = "mention-item";
    item.textContent = `@${u}`;
    item.onclick = () => {
      msgInput.value = val.replace(/@([a-z0-9_]*)$/i, `@${u} `);
      mentionPopup.classList.add("hidden");
      msgInput.focus();
    };
    mentionPopup.appendChild(item);
  });
  mentionPopup.classList.remove("hidden");
});

// Build the full /commands list grouped by Server Owner & each Bot @username
function showAllCommandsNotice() {
  let html = `<strong>SERVER COMMANDS</strong><br/>`;
  html += `<code>/commands</code> — Show all server & bot commands<br/>`;
  if (activeServer && activeServer.owner === currentUser) {
    html += `<code>/invite @user</code> — Invite a user to the server<br/>`;
    html += `<code>/kick @user</code> — Remove a member from the server<br/>`;
    html += `<code>/rename Name</code> — Rename the server<br/>`;
    html += `<code>/clear</code> — Clear messages in this room<br/>`;
  }

  if (activeServer && serverBotsCache.length > 0) {
    serverBotsCache.forEach((bot) => {
      html += `<br/><strong>@${bot.username}</strong> <span class="bot-badge">${bot.tag}</span><br/>`;
      // Extract commands from bot.js (!cmd) or manifest
      const codeMatches = Array.from(new Set((bot.code.match(/![a-z0-9_]+/gi) || [])));
      if (codeMatches.length > 0) {
        html += codeMatches.map((c) => `<code>${c}</code>`).join(" • ") + `<br/>`;
      } else {
        html += `<span class="muted">No slash/bang commands declared</span><br/>`;
      }
    });
  }
  showSystemNotice(html, true);
}

async function sendChatPayload(content, mediaUrl) {
  if (!activeChat) return;
  await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "send",
      sender: currentUser,
      receiver: activeChat.type === "dm" ? activeChat.target : "",
      roomId: activeChat.room ? activeChat.room.id : null,
      channelId: activeChat.channel ? activeChat.channel.id : null,
      content: content || "",
      mediaUrl: mediaUrl || "",
    }),
  });
  await loadMessages(true);
  if (activeServer && content) await runServerBots("onMessage", { sender: currentUser, content });
}

document.getElementById("message-form").onsubmit = async (e) => {
  e.preventDefault();
  const content = msgInput.value.trim();
  const media = pendingChatMedia;
  if ((!content && !media) || !activeChat) return;

  msgInput.value = "";
  pendingChatMedia = "";
  document.getElementById("media-preview-bar").classList.add("hidden");
  mentionPopup.classList.add("hidden");

  if (content.toLowerCase() === "/commands" || content.toLowerCase() === "/help") {
    showAllCommandsNotice();
    return;
  }

  if (content.startsWith("/") && activeChat.room) {
    const res = await fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "server_command",
        sender: currentUser,
        roomId: activeChat.room.id,
        channelId: activeChat.channel?.id || null,
        command: content,
      }),
    });
    const data = await res.json();
    if (content.startsWith("/clear")) await loadMessages(true);
    showSystemNotice(res.ok ? data.notice : data.error);
    refreshSidebar();
    if (activeServer) loadServerMembers(activeServer.id);
    return;
  }

  await sendChatPayload(content, media);
};

// --- PEERJS VOICE, VIDEO & SCREEN SHARE ---
function initPeer() {
  peer = new Peer(PEER_PREFIX + currentUser);
  peer.on("call", (call) => {
    incomingCallObj = call;
    const callerName = call.peer.replace(PEER_PREFIX, "");
    document.getElementById("incoming-caller-text").textContent = `Incoming call from @${callerName}...`;
    document.getElementById("incoming-call-banner").classList.remove("hidden");
  });
}

function getCallTarget() {
  if (activeChat?.type === "dm") return activeChat.target;
  if (activeChat?.room) {
    const members = activeChat.room.members.split(",").map((m) => m.trim());
    return members.find((m) => m !== currentUser) || currentUser;
  }
  return null;
}

async function startCall(withVideo) {
  const target = getCallTarget();
  if (!target) return;
  localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: withVideo });
  showCallStage(localStream, target);
  const call = peer.call(PEER_PREFIX + target, localStream, { metadata: { video: withVideo } });
  bindCallEvents(call);
}

document.getElementById("btn-audio-call").onclick = () => startCall(false);
document.getElementById("btn-video-call").onclick = () => startCall(true);

document.getElementById("btn-accept-call").onclick = async () => {
  document.getElementById("incoming-call-banner").classList.add("hidden");
  if (!incomingCallObj) return;
  const wantsVideo = incomingCallObj.metadata?.video ?? true;
  localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: wantsVideo });
  const callerName = incomingCallObj.peer.replace(PEER_PREFIX, "");
  showCallStage(localStream, callerName);
  incomingCallObj.answer(localStream);
  bindCallEvents(incomingCallObj);
  incomingCallObj = null;
};

document.getElementById("btn-reject-call").onclick = () => {
  if (incomingCallObj) incomingCallObj.close();
  incomingCallObj = null;
  document.getElementById("incoming-call-banner").classList.add("hidden");
};

function bindCallEvents(call) {
  currentCall = call;
  call.on("stream", (remoteStream) => (document.getElementById("remote-video").srcObject = remoteStream));
  call.on("close", endCallCleanup);
  call.on("error", endCallCleanup);
}

function showCallStage(stream, remoteName) {
  document.getElementById("call-stage").classList.remove("hidden");
  document.getElementById("local-video").srcObject = stream;
  document.getElementById("remote-label").textContent = `@${remoteName}`;
  refreshIcons();
}

function endCallCleanup() {
  if (currentCall) currentCall.close();
  if (localStream) localStream.getTracks().forEach((t) => t.stop());
  currentCall = null;
  localStream = null;
  document.getElementById("call-stage").classList.add("hidden");
  document.getElementById("remote-video").srcObject = null;
  document.getElementById("local-video").srcObject = null;
}

document.getElementById("btn-end-call").onclick = endCallCleanup;

document.getElementById("btn-toggle-mic").onclick = (e) => {
  const track = localStream?.getAudioTracks()[0];
  if (!track) return;
  track.enabled = !track.enabled;
  e.currentTarget.classList.toggle("active", !track.enabled);
};

document.getElementById("btn-toggle-cam").onclick = (e) => {
  const track = localStream?.getVideoTracks()[0];
  if (!track) return;
  track.enabled = !track.enabled;
  e.currentTarget.classList.toggle("active", !track.enabled);
};

document.getElementById("btn-share-screen").onclick = async () => {
  if (!currentCall) return;
  const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
  const screenTrack = screenStream.getVideoTracks()[0];
  const sender = currentCall.peerConnection.getSenders().find((s) => s.track?.kind === "video");
  if (sender) sender.replaceTrack(screenTrack);
  document.getElementById("local-video").srcObject = screenStream;

  screenTrack.onended = () => {
    const camTrack = localStream?.getVideoTracks()[0];
    if (sender && camTrack) sender.replaceTrack(camTrack);
    document.getElementById("local-video").srcObject = localStream;
  };
};
