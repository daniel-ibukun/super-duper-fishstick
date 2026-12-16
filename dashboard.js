// ========================================
// FIREBASE
// ========================================

import { auth, db } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/12.1.0/firebase-auth.js";

import {
  collection,
  doc,
  getDoc,
  addDoc,
  query,
  orderBy,
  onSnapshot,
  setDoc,
  updateDoc,
  serverTimestamp,
  limit
} from "https://www.gstatic.com/firebasejs/12.1.0/firebase-firestore.js";


// ========================================
// HTML ELEMENTS
// ========================================

const $ = id => document.getElementById(id);

const sidebar = $("sidebar");
const chat = $("chat");
const backBtn = $("backBtn");

const usersList = $("usersList");
const messagesBox = $("messages");

const myName = $("myName");
const myAvatar = $("myAvatar");
const myStatus = $("myStatus");

const chatName = $("chatName");
const chatAvatar = $("chatAvatar");
const chatStatus = $("chatStatus");

const messageForm = $("messageForm");
const messageInput = $("messageInput");
const sendBtn = $("sendBtn");

const logoutBtn = $("logoutBtn");


// ========================================
// CONFIGURATION
// ========================================

const CONFIG = {
  loginPage: "index.html",
  messageLimit: 300,
  maximumMessageLength: 4000,
  mobileBreakpoint: 700
};


// ========================================
// APPLICATION STATE
// ========================================

let currentUser = null;
let currentProfile = null;
let selectedUser = null;

let unsubscribeMessages = null;
let unsubscribeUsers = null;

let authInitialized = false;
let sendingMessage = false;
let loggingOut = false;

let allUsers = [];


// ========================================
// AUTHENTICATION
// ========================================

onAuthStateChanged(auth, async user => {

  if (!user) {
    cleanupListeners();
    window.location.replace(CONFIG.loginPage);
    return;
  }

  if (authInitialized) return;

  authInitialized = true;
  currentUser = user;

  try {

    await loadMyProfile();
    await setOnlineStatus();
    listenForUsers();
    updateMyStatus("Online");

  } catch (error) {

    console.error("Dashboard error:", error);

    alert("Could not load dashboard.");

  }

});


// ========================================
// LOAD PROFILE
// ========================================

async function loadMyProfile() {

  const userRef = doc(db, "users", currentUser.uid);

  const snapshot = await getDoc(userRef);

  if (!snapshot.exists()) {

    const name =
      currentUser.displayName ||
      currentUser.email?.split("@")[0] ||
      "Family Member";

    currentProfile = {
      name,
      email: currentUser.email || "",
      status: "online",
      role: "user",
      familyId: null
    };

    await setDoc(userRef, {
      ...currentProfile,
      lastLogin: serverTimestamp(),
      lastSeen: serverTimestamp(),
      lastLogout: null,
      createdAt: serverTimestamp()
    });

  } else {

    currentProfile = snapshot.data();

  }

  const name =
    currentProfile.name ||
    currentUser.email?.split("@")[0] ||
    "Family Member";

  myName.textContent = name;
  myAvatar.textContent = name.charAt(0).toUpperCase();

}


// ========================================
// ONLINE STATUS
// ========================================

async function setOnlineStatus() {

  await updateDoc(
    doc(db, "users", currentUser.uid),
    {
      status: "online",
      lastLogin: serverTimestamp(),
      lastSeen: serverTimestamp()
    }
  );

  updateMyStatus("Online");

}

function updateMyStatus(status) {
  myStatus.textContent = status;
}
// ========================================
// REAL-TIME FAMILY MEMBERS
// ========================================

function listenForUsers() {

  if (unsubscribeUsers) {
    unsubscribeUsers();
  }

  usersList.textContent = "Loading family members...";

  unsubscribeUsers = onSnapshot(
    collection(db, "users"),

    snapshot => {

      allUsers = [];

      snapshot.forEach(userDoc => {

        if (userDoc.id === currentUser.uid) return;

        const user = userDoc.data();

        if (
          currentProfile.familyId &&
          user.familyId !== currentProfile.familyId
        ) return;

        allUsers.push({
          uid: userDoc.id,
          ...user
        });

      });

      renderUsers();

      if (selectedUser) {

        const updatedUser = allUsers.find(
          user => user.uid === selectedUser.uid
        );

        if (updatedUser) {
          selectedUser = updatedUser;
          updateChatHeader();
        }

      }

    },

    error => {
      console.error("Users error:", error);
      usersList.textContent = "Could not load family members.";
    }
  );

}


// ========================================
// RENDER FAMILY MEMBERS
// ========================================

function renderUsers(searchTerm = "") {

  usersList.replaceChildren();

  const term = searchTerm.trim().toLowerCase();

  const filteredUsers = allUsers.filter(user => {

    const name = (user.name || "").toLowerCase();
    const email = (user.email || "").toLowerCase();

    return name.includes(term) || email.includes(term);

  });

  filteredUsers.sort((a, b) => {

    if (a.status === "online" && b.status !== "online") return -1;

    if (a.status !== "online" && b.status === "online") return 1;

    return (a.name || "").localeCompare(b.name || "");

  });

  if (!filteredUsers.length) {

    const empty = document.createElement("p");

    empty.className = "loading";

    empty.textContent = term
      ? "No matching family members."
      : "No family members found.";

    usersList.appendChild(empty);

    return;

  }

  filteredUsers.forEach(user => {

    const name =
      user.name ||
      user.email?.split("@")[0] ||
      "Family Member";

    const button = document.createElement("button");

    button.type = "button";
    button.className = "user-item";

    if (selectedUser?.uid === user.uid) {
      button.classList.add("active");
    }

    const avatar = document.createElement("div");

    avatar.className = "avatar";
    avatar.textContent = name.charAt(0).toUpperCase();

    const info = document.createElement("div");

    info.className = "user-info";

    const username = document.createElement("strong");

    username.textContent = name;

    const status = document.createElement("span");

    status.className = "status";

    const dot = document.createElement("span");

    dot.className =
      user.status === "online" ? "online" : "offline";

    const statusText = document.createElement("span");

    statusText.textContent =
      user.status === "online"
        ? "Online"
        : formatLastSeen(user.lastSeen);

    status.append(dot, statusText);

    info.append(username, status);

    button.append(avatar, info);

    button.addEventListener("click", () => {

      selectUser(user);

      renderUsers(
        document.getElementById("userSearch")?.value || ""
      );

    });

    usersList.appendChild(button);

  });

}


// ========================================
// SEARCH FAMILY MEMBERS
// ========================================

function createSearch() {

  if (document.getElementById("userSearch")) return;

  const search = document.createElement("input");

  search.type = "search";
  search.id = "userSearch";
  search.placeholder = "Search family members...";

  usersList.parentElement.insertBefore(
    search,
    usersList
  );

  search.addEventListener("input", () => {
    renderUsers(search.value);
  });

}

createSearch();


// ========================================
// SELECT USER
// ========================================

function selectUser(user) {

  if (!user || user.uid === currentUser.uid) return;

  selectedUser = user;

  updateChatHeader();

  messageInput.disabled = false;
  sendBtn.disabled = false;

  listenForMessages();

  if (window.innerWidth <= 700) {

    sidebar.classList.add("mobile-hidden");

    chat.classList.add("mobile-open");

  }

  setTimeout(() => messageInput.focus(), 100);

}


// ========================================
// UPDATE CHAT HEADER
// ========================================

function updateChatHeader() {

  if (!selectedUser) return;

  const name =
    selectedUser.name ||
    selectedUser.email?.split("@")[0] ||
    "Family Member";

  chatName.textContent = name;

  chatAvatar.textContent =
    name.charAt(0).toUpperCase();

  chatStatus.textContent =
    selectedUser.status === "online"
      ? "Online"
      : formatLastSeen(selectedUser.lastSeen);

}


// ========================================
// BACK BUTTON
// ========================================

backBtn.addEventListener("click", () => {

  chat.classList.remove("mobile-open");

  sidebar.classList.remove("mobile-hidden");

});


// ========================================
// CONVERSATION ID
// ========================================

function getConversationId(uid1, uid2) {

  return [uid1, uid2].sort().join("_");

}


// ========================================
// REAL-TIME MESSAGES
// ========================================

function listenForMessages() {

  if (unsubscribeMessages) {

    unsubscribeMessages();

    unsubscribeMessages = null;

  }

  if (!selectedUser) return;

  const conversationId = getConversationId(
    currentUser.uid,
    selectedUser.uid
  );

  const messagesRef = collection(
    db,
    "conversations",
    conversationId,
    "messages"
  );

  const messagesQuery = query(
    messagesRef,
    orderBy("createdAt", "asc"),
    limit(300)
  );

  messagesBox.textContent = "Loading messages...";

  unsubscribeMessages = onSnapshot(
    messagesQuery,

    snapshot => {

      messagesBox.replaceChildren();

      if (snapshot.empty) {

        const empty = document.createElement("div");

        empty.className = "empty-chat";

        empty.textContent = "No messages yet. Start chatting!";

        messagesBox.appendChild(empty);

        return;

      }

      snapshot.forEach(messageDoc => {

        displayMessage(messageDoc.data());

      });

      messagesBox.scrollTop =
        messagesBox.scrollHeight;

    },

    error => {

      console.error("Message error:", error);

      messagesBox.textContent =
        "Could not load messages.";

    }
  );

}


// ========================================
// DISPLAY MESSAGE
// ========================================

function displayMessage(message) {

  const element = document.createElement("div");

  const isMine =
    message.senderId === currentUser.uid;

  element.className = isMine
    ? "message sent"
    : "message received";

  const text = document.createElement("div");

  text.className = "message-text";

  text.textContent = message.text || "";

  const time = document.createElement("div");

  time.className = "message-time";

  time.textContent = formatTime(message.createdAt);

  element.append(text, time);

  messagesBox.appendChild(element);

}


// ========================================
// FORMAT MESSAGE TIME
// ========================================

function formatTime(timestamp) {

  if (!timestamp?.toDate) return "Sending...";

  return timestamp.toDate().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  });

}


// ========================================
// LAST SEEN
// ========================================

function formatLastSeen(timestamp) {

  if (!timestamp?.toDate) return "Offline";

  return "Last seen " + timestamp.toDate().toLocaleString([], {
    dateStyle: "short",
    timeStyle: "short"
  });

}
// ========================================
// SEND MESSAGE
// ========================================

messageForm.addEventListener("submit", async event => {

  event.preventDefault();

  if (!currentUser || !selectedUser) {
    showNotification("Select a family member first.", "error");
    return;
  }

  if (sendingMessage) return;

  const text = messageInput.value.trim();

  if (!text) return;

  if (text.length > 4000) {
    showNotification("Message is too long.", "error");
    return;
  }

  const recipientId = selectedUser.uid;

  const conversationId = getConversationId(
    currentUser.uid,
    recipientId
  );

  const messagesRef = collection(
    db,
    "conversations",
    conversationId,
    "messages"
  );

  sendingMessage = true;

  sendBtn.disabled = true;
  messageInput.disabled = true;

  try {

    messageInput.value = "";

    await addDoc(messagesRef, {

      senderId: currentUser.uid,

      receiverId: recipientId,

      text: text,

      createdAt: serverTimestamp()

    });

  } catch (error) {

    console.error("Send message error:", error);

    if (!messageInput.value) {
      messageInput.value = text;
    }

    showNotification(
      "Message could not be sent. Try again.",
      "error"
    );

  } finally {

    sendingMessage = false;

    messageInput.disabled = !selectedUser;
    sendBtn.disabled = !selectedUser;

    messageInput.focus();

  }

});


// ========================================
// ENTER TO SEND
// ========================================

messageInput.addEventListener("keydown", event => {

  if (event.key === "Enter" && !event.shiftKey) {

    event.preventDefault();

    messageForm.requestSubmit();

  }

});


// ========================================
// MESSAGE COUNTER
// ========================================

function createMessageCounter() {

  if (document.getElementById("messageCounter")) return;

  const counter = document.createElement("small");

  counter.id = "messageCounter";

  counter.textContent = "0 / 4000";

  messageInput.insertAdjacentElement(
    "afterend",
    counter
  );

}

createMessageCounter();


messageInput.addEventListener("input", () => {

  const counter = document.getElementById("messageCounter");

  const length = messageInput.value.length;

  counter.textContent = `${length} / 4000`;

  counter.style.color =
    length > 4000 ? "red" : "";

  sendBtn.disabled =
    !selectedUser || length > 4000;

});


// ========================================
// NOTIFICATIONS
// ========================================

function showNotification(text, type = "info") {

  let notification = document.getElementById(
    "chatNotification"
  );

  if (!notification) {

    notification = document.createElement("div");

    notification.id = "chatNotification";

    notification.setAttribute("role", "status");

    notification.setAttribute("aria-live", "polite");

    document.body.appendChild(notification);

  }

  notification.textContent = text;

  notification.className = `notification ${type}`;

}


// ========================================
// SCROLL TO LATEST MESSAGE
// ========================================

function scrollToLatestMessage() {

  messagesBox.scrollTop = messagesBox.scrollHeight;

}


// ========================================
// LOGOUT
// ========================================

logoutBtn.addEventListener("click", async () => {

  if (!currentUser || loggingOut) return;

  loggingOut = true;

  logoutBtn.disabled = true;

  try {

    await updateDoc(
      doc(db, "users", currentUser.uid),
      {
        status: "offline",

        lastLogout: serverTimestamp(),

        lastSeen: serverTimestamp()
      }
    );

    await signOut(auth);

    cleanupListeners();

    window.location.replace("index.html");

  } catch (error) {

    console.error("Logout error:", error);

    showNotification(
      "Could not log out. Please try again.",
      "error"
    );

    loggingOut = false;

    logoutBtn.disabled = false;

  }

});


// ========================================
// CLEANUP FIRESTORE LISTENERS
// ========================================

function cleanupListeners() {

  if (unsubscribeMessages) {

    unsubscribeMessages();

    unsubscribeMessages = null;

  }

  if (unsubscribeUsers) {

    unsubscribeUsers();

    unsubscribeUsers = null;

  }

}


// ========================================
// PAGE CLEANUP
// ========================================

window.addEventListener("pagehide", () => {

  cleanupListeners();

});


// ========================================
// INTERNET CONNECTION STATUS
// ========================================

window.addEventListener("offline", () => {

  showNotification(
    "You are offline. Check your internet connection.",
    "error"
  );

});


window.addEventListener("online", () => {

  showNotification(
    "Connection restored.",
    "success"
  );

});


// ========================================
// END OF FAMILY CHAT DASHBOARD
// ========================================
