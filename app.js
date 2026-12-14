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
let activeChat = null;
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

// Resize & compress uploaded image files to fit cleanly in D1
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
    if (activeChat) loadMessages();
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
// --- SIDEBAR: FRIENDS, REQUESTS, GROUPS & SERVERS ---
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
      if (activeChat?.type === "room" && activeChat.room.id === room.id) li.classList.add("active");
      li.onclick = () => openRoom(room);
      groupList.appendChild(li);
    } else {
      const btn = document.createElement("button");
      btn.className = "rail-icon";
      btn.title = room.name;
      btn.innerHTML = `${room.name.slice(0, 2).toUpperCase()}<span class="rail-pill"></span>`;
      if (activeChat?.type === "room" && activeChat.room.id === room.id) btn.classList.add("active");
      btn.onclick = () => openRoom(room);
      serverList.appendChild(btn);
    }
  });
}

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
  document.getElementById("chat-with-title").textContent = username;
  document.getElementById("call-controls").classList.remove("hidden");
  document.getElementById("message-form").classList.remove("hidden");
  refreshSidebar();
  loadMessages();
}

function openRoom(room) {
  activeChat = { type: "room", room };
  document.getElementById("chat-with-title").textContent = `${room.name} (${room.members})`;
  document.getElementById("call-controls").classList.add("hidden");
  document.getElementById("message-form").classList.remove("hidden");
  refreshSidebar();
  loadMessages();
}

const openRoomModal = () => document.getElementById("room-modal").classList.remove("hidden");
document.getElementById("btn-open-room-modal").onclick = openRoomModal;
document.getElementById("btn-open-room-modal-top").onclick = openRoomModal;
document.getElementById("btn-close-room").onclick = () =>
  document.getElementById("room-modal").classList.add("hidden");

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
  openProfileModal(currentUser);
};

// --- MESSAGES & @MENTIONS ---
function formatMessageHTML(text) {
  const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return escaped.replace(/(@[a-z0-9_]+)/gi, '<span class="mention-tag">$1</span>');
}

async function loadMessages() {
  if (!activeChat) return;
  const query = activeChat.type === "room"
    ? `action=messages&roomId=${activeChat.room.id}`
    : `action=messages&u1=${currentUser}&u2=${activeChat.target}`;

  const res = await fetch(`/api?${query}`);
  const data = await res.json();
  const feed = document.getElementById("message-feed");
  feed.innerHTML = "";

  (data.messages || []).forEach((m) => {
    const div = document.createElement("div");
    const isMe = m.sender === currentUser;
    const mentionsMe = m.content.toLowerCase().includes(`@${currentUser}`);
    div.className = `msg ${isMe ? "sent" : "received"} ${mentionsMe && !isMe ? "mentioned-me" : ""}`;
    div.innerHTML = `<div class="msg-sender" onclick="openProfileModal('${m.sender}')">@${m.sender}</div>
      <div>${formatMessageHTML(m.content)}</div>`;
    feed.appendChild(div);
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
  const pool = activeChat?.type === "room"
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

  await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "send",
      sender: currentUser,
      receiver: activeChat.type === "dm" ? activeChat.target : "",
      roomId: activeChat.type === "room" ? activeChat.room.id : null,
      content,
    }),
  });
  loadMessages();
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

async function startCall(withVideo) {
  if (activeChat?.type !== "dm") return;
  localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: withVideo });
  showCallStage(localStream, activeChat.target);
  const call = peer.call(PEER_PREFIX + activeChat.target, localStream, { metadata: { video: withVideo } });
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
