// Dynamically load PeerJS by joining URL parts
const peerScript = document.createElement("script");
peerScript.src = ["https://", "unpkg.com/", "peerjs@1.5.4/", "dist/", "peerjs.min.js"].join("");
document.head.appendChild(peerScript);

let currentUser = null;
let selectedUser = null;
let peer = null;
let currentCall = null;
let localStream = null;
let incomingCallObj = null;
let pollInterval = null;

const PEER_PREFIX = "daedelos-v1-";

// DOM Elements
const authScreen = document.getElementById("auth-screen");
const appScreen = document.getElementById("app-screen");
const authError = document.getElementById("auth-error");

// --- AUTHENTICATION ---
async function handleAuth(action) {
  const username = document.getElementById("auth-username").value.trim().toLowerCase();
  const password = document.getElementById("auth-password").value;
  if (!username || !password) return (authError.textContent = "Enter username and password.");

  const res = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, username, password }),
  });
  const data = await res.json();

  if (!res.ok) {
    authError.textContent = data.error || "Authentication failed";
    return;
  }

  currentUser = data.username;
  startApp();
}

document.getElementById("btn-login").onclick = () => handleAuth("login");
document.getElementById("btn-register").onclick = () => handleAuth("register");
document.getElementById("btn-logout").onclick = () => location.reload();

// --- APP INITIALIZATION ---
function startApp() {
  authScreen.classList.add("hidden");
  appScreen.classList.remove("hidden");
  document.getElementById("current-user-badge").textContent = currentUser;

  initPeer();
  loadUsers();
  pollInterval = setInterval(() => {
    loadUsers();
    if (selectedUser) loadMessages();
  }, 2500);
}

// --- PEERJS (VOICE, VIDEO & SCREEN SHARE) ---
function initPeer() {
  peer = new Peer(PEER_PREFIX + currentUser);

  peer.on("call", (call) => {
    incomingCallObj = call;
    const callerName = call.peer.replace(PEER_PREFIX, "");
    document.getElementById("incoming-caller-text").textContent = `Incoming call from ${callerName}...`;
    document.getElementById("incoming-call-banner").classList.remove("hidden");
  });
}

async function startCall(withVideo) {
  if (!selectedUser) return;
  try {
    localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: withVideo });
    showCallStage(localStream, selectedUser);

    const call = peer.call(PEER_PREFIX + selectedUser, localStream, {
      metadata: { video: withVideo },
    });
    bindCallEvents(call);
  } catch (err) {
    alert("Could not access microphone/camera: " + err.message);
  }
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
  call.on("stream", (remoteStream) => {
    document.getElementById("remote-video").srcObject = remoteStream;
  });
  call.on("close", endCallCleanup);
  call.on("error", endCallCleanup);
}

function showCallStage(stream, remoteName) {
  document.getElementById("call-stage").classList.remove("hidden");
  document.getElementById("local-video").srcObject = stream;
  document.getElementById("remote-label").textContent = remoteName;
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

// --- IN-CALL CONTROLS & SCREEN SHARING ---
document.getElementById("btn-toggle-mic").onclick = (e) => {
  if (!localStream) return;
  const audioTrack = localStream.getAudioTracks()[0];
  if (audioTrack) {
    audioTrack.enabled = !audioTrack.enabled;
    e.target.textContent = audioTrack.enabled ? "Mute Mic" : "Unmute Mic";
    e.target.classList.toggle("active", !audioTrack.enabled);
  }
};

document.getElementById("btn-toggle-cam").onclick = (e) => {
  if (!localStream) return;
  const videoTrack = localStream.getVideoTracks()[0];
  if (videoTrack) {
    videoTrack.enabled = !videoTrack.enabled;
    e.target.textContent = videoTrack.enabled ? "Toggle Cam" : "Cam Off";
    e.target.classList.toggle("active", !videoTrack.enabled);
  }
};

document.getElementById("btn-share-screen").onclick = async () => {
  if (!currentCall) return;
  try {
    const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
    const screenTrack = screenStream.getVideoTracks()[0];

    // Replace video track being sent over WebRTC
    const sender = currentCall.peerConnection
      .getSenders()
      .find((s) => s.track && s.track.kind === "video");

    if (sender) {
      sender.replaceTrack(screenTrack);
    }
    document.getElementById("local-video").srcObject = screenStream;

    // Revert back to camera when user clicks "Stop sharing" in browser bar
    screenTrack.onended = () => {
      const camTrack = localStream?.getVideoTracks()[0];
      if (sender && camTrack) sender.replaceTrack(camTrack);
      document.getElementById("local-video").srcObject = localStream;
    };
  } catch (err) {
    console.error("Screen share cancelled:", err);
  }
};

// --- MESSAGING & USERS ---
async function loadUsers() {
  const res = await fetch("/api?action=users");
  const data = await res.json();
  const list = document.getElementById("user-list");
  list.innerHTML = "";

  (data.users || []).forEach((u) => {
    if (u.username === currentUser) return;
    const li = document.createElement("li");
    li.textContent = u.username;
    if (u.username === selectedUser) li.classList.add("active");
    li.onclick = () => selectUser(u.username);
    list.appendChild(li);
  });
}

function selectUser(username) {
  selectedUser = username;
  document.getElementById("chat-with-title").textContent = `Chatting with ${username}`;
  document.getElementById("call-controls").classList.remove("hidden");
  document.getElementById("message-form").classList.remove("hidden");
  loadUsers();
  loadMessages();
}

async function loadMessages() {
  if (!selectedUser) return;
  const res = await fetch(`/api?action=messages&u1=${currentUser}&u2=${selectedUser}`);
  const data = await res.json();
  const feed = document.getElementById("message-feed");
  feed.innerHTML = "";

  (data.messages || []).forEach((m) => {
    const div = document.createElement("div");
    div.className = `msg ${m.sender === currentUser ? "sent" : "received"}`;
    div.textContent = m.content;
    feed.appendChild(div);
  });
  feed.scrollTop = feed.scrollHeight;
}

document.getElementById("message-form").onsubmit = async (e) => {
  e.preventDefault();
  const input = document.getElementById("message-input");
  const content = input.value.trim();
  if (!content || !selectedUser) return;

  input.value = "";
  await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "send",
      sender: currentUser,
      receiver: selectedUser,
      content,
    }),
  });
  loadMessages();
};
