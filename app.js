// Dynamically load PeerJS & Lucide SVG Icons by joining URL parts
const peerScript = document.createElement("script");
peerScript.src = ["https://", "unpkg.com/", "peerjs@1.5.4/", "dist/", "peerjs.min.js"].join("");
document.head.appendChild(peerScript);

const iconScript = document.createElement("script");
iconScript.src = ["https://", "unpkg.com/", "lucide@latest/", "dist/umd/", "lucide.min.js"].join("");
iconScript.onload = () => window.lucide && window.lucide.createIcons();
document.head.appendChild(iconScript);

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
let pendingAvatarData = "";
let pendingBannerData = "";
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
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// --- AUTH ---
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

// --- INIT ---
async function startApp() {
  document.getElementById("auth-screen").classList.add("hidden");
  document.getElementById("app-screen").classList.remove("hidden");
  refreshIcons();

  initPeer();
  await loadMyProfile();
  await refreshSidebar();

  setInterval(() => {
    refreshSidebar();
    if (activeServer) loadServerMembers(activeServer.id);
    if (activeChat) loadMessages(false);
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
// --- SIDEBAR: HOME (DMS/GROUPS) & SERVERS ---
document.getElementById("btn-home-dms").onclick = () => {
  activeServer = null;
  document.getElementById("btn-home-dms").classList.add("active");
  document.getElementById("sidebar-title").textContent = "DAEDELOS";
  document.getElementById("home-sidebar-view").classList.remove("hidden");
  document.getElementById("server-sidebar-view").classList.add("hidden");
  document.getElementById("btn-server-invite").classList.add("hidden");
  document.getElementById("btn-new-channel").classList.add("hidden");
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
  document.getElementById("btn-home-dms").classList.remove("active");
  document.getElementById("sidebar-title").textContent = room.name;
  document.getElementById("home-sidebar-view").classList.add("hidden");
  document.getElementById("server-sidebar-view").classList.remove("hidden");
  document.getElementById("btn-server-invite").classList.remove("hidden");
  document.getElementById("btn-toggle-members").classList.remove("hidden");
  document.getElementById("members-drawer").classList.remove("hidden");

  if (room.owner === currentUser) {
    document.getElementById("btn-new-channel").classList.remove("hidden");
  } else {
    document.getElementById("btn-new-channel").classList.add("hidden");
  }

  refreshIcons();
  refreshSidebar();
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
    li.textContent = `${isVoice ? "🔊" : "#"} ${ch.name}`;
    if (activeChat?.type === "channel" && activeChat.channel.id === ch.id) li.classList.add("active");
    li.onclick = () => selectServerChannel(activeServer, ch);
    (isVoice ? voiceList : textList).appendChild(li);
  });

  if (channels.length > 0 && (!activeChat || activeChat.room?.id !== roomId)) {
    selectServerChannel(activeServer, channels[0]);
  }
}

function selectServerChannel(room, channel) {
  activeChat = { type: "channel", room, channel };
  lastMessageSignature = "";
  const isVoice = channel.kind === "voice";
  document.getElementById("chat-with-title").textContent = channel.name;
  document.getElementById("message-form").classList.remove("hidden");
  document.getElementById("btn-view-profile").classList.add("hidden");
  document.getElementById("call-controls").classList.remove("hidden");

  loadServerChannels(room.id);
  loadMessages(true);
  if (isVoice) startCall(true);
}

async function loadServerMembers(roomId) {
  const res = await fetch(`/api?action=room_members&roomId=${roomId}`);
  const data = await res.json();
  const list = document.getElementById("server-member-list");
  list.innerHTML = "";

  (data.members || []).forEach((m) => {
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
  if (!activeServer) return;
  document.getElementById("channel-kind").value = kind;
  document.getElementById("channel-modal").classList.remove("hidden");
};
document.getElementById("btn-new-channel").onclick = () => openChannelModal("text");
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
  document.getElementById("call-controls").classList.remove("hidden");
  document.getElementById("btn-view-profile").classList.add("hidden");
  document.getElementById("message-form").classList.remove("hidden");
  refreshIcons();
  refreshSidebar();
  loadMessages(true);
}
// --- PROFILE VIEWER & FILE UPLOAD CUSTOMIZER ---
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

// --- DISCORD MESSAGES, @MENTIONS & OWNER /COMMANDS ---
function formatMessageHTML(text) {
  const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return escaped.replace(/(@[a-z0-9_]+)/gi, '<span class="mention-tag" onclick="openProfileModal(\'$1\'.slice(1))">$1</span>');
}

function formatTimestamp(ts) {
  if (!ts) return "Today";
  const d = new Date(ts + "Z");
  return isNaN(d) ? ts : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function showSystemNotice(text) {
  const feed = document.getElementById("message-feed");
  const div = document.createElement("div");
  div.className = "system-notice";
  div.textContent = text;
  feed.appendChild(div);
  feed.scrollTop = feed.scrollHeight;
}

async function loadMessages(forceRender = false) {
  if (!activeChat) return;
  let query = "";
  if (activeChat.type === "channel") {
    query = `action=messages&channelId=${activeChat.channel.id}`;
  } else if (activeChat.type === "group") {
    query = `action=messages&roomId=${activeChat.room.id}`;
  } else {
    query = `action=messages&u1=${currentUser}&u2=${activeChat.target}`;
  }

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
    const isMe = m.sender === currentUser;
    const mentionsMe = m.content.toLowerCase().includes(`@${currentUser}`);
    const displayName = m.display_name || m.sender;
    const avatarSrc = m.avatar_url || DEFAULT_AVATAR;

    row.className = `msg-row ${mentionsMe && !isMe ? "mentioned-me" : ""}`;
    row.innerHTML = `
      <img class="msg-avatar" src="${avatarSrc}" onclick="openProfileModal('${m.sender}')" alt="" />
      <div class="msg-body">
        <div class="msg-header">
          <span class="msg-author ${isMe ? "is-me" : ""}" onclick="openProfileModal('${m.sender}')">${displayName}</span>
          <span class="msg-time">@${m.sender} • ${formatTimestamp(m.created_at)}</span>
        </div>
        <div class="msg-text">${formatMessageHTML(m.content)}</div>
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

document.getElementById("message-form").onsubmit = async (e) => {
  e.preventDefault();
  const content = msgInput.value.trim();
  if (!content || !activeChat) return;

  msgInput.value = "";
  mentionPopup.classList.add("hidden");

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

  await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "send",
      sender: currentUser,
      receiver: activeChat.type === "dm" ? activeChat.target : "",
      roomId: activeChat.room ? activeChat.room.id : null,
      channelId: activeChat.channel ? activeChat.channel.id : null,
      content,
    }),
  });
  loadMessages(true);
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
