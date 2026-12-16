
// ========================================
// FAMILY CHAT - AUTH.JS
// ========================================

// FIREBASE CONFIGURATION (UNCHANGED)

import { auth, db } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  reload,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence
} from "https://www.gstatic.com/firebasejs/12.1.0/firebase-auth.js";

import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.1.0/firebase-firestore.js";


// ========================================
// HTML ELEMENTS
// ========================================

const $ = id => document.getElementById(id);

const loginForm = $("loginForm");
const signupForm = $("signupForm");
const showSignup = $("showSignup");

const formTitle = $("formTitle");
const switchText = $("switchText");
const message = $("message");

const loginEmail = $("email");
const loginPassword = $("password");

const signupName = $("signupName");
const signupEmail = $("signupEmail");
const signupPassword = $("signupPassword");


// ========================================
// CONFIGURATION
// ========================================

const CONFIG = {
  dashboard: "dashboard.html",
  minimumPasswordLength: 6,
  requireEmailVerification: true
};

let loginInProgress = false;
let signupInProgress = false;


// ========================================
// MESSAGE SYSTEM
// ========================================

function showMessage(text, type = "error") {

  const colors = {
    success: "#128c7e",
    error: "#dc3545",
    loading: "#128c7e",
    info: "#0d6efd"
  };

  message.textContent = text;
  message.style.color = colors[type] || colors.info;

}


// ========================================
// VALIDATION
// ========================================

function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

function validateEmail(email) {

  if (!email) {
    return "Please enter your email address.";
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return "Please enter a valid email address.";
  }

  return null;
}

function validatePassword(password) {

  if (!password) {
    return "Please enter your password.";
  }

  if (password.length < CONFIG.minimumPasswordLength) {
    return "Password must contain at least 6 characters.";
  }

  return null;
}


// ========================================
// DYNAMIC FEATURES
// ========================================

function createExtraFeatures() {

  const loginButton = loginForm.querySelector(
    'button[type="submit"]'
  );

  const signupButton = signupForm.querySelector(
    'button[type="submit"]'
  );

  if (!loginButton || !signupButton) {
    throw new Error("Authentication buttons are missing.");
  }

  // Remember me

  const rememberLabel = document.createElement("label");

  const rememberMe = document.createElement("input");

  rememberMe.type = "checkbox";
  rememberMe.id = "rememberMe";
  rememberMe.checked = true;

  rememberLabel.append(
    rememberMe,
    document.createTextNode(" Remember me")
  );

  loginForm.insertBefore(rememberLabel, loginButton);

  // Forgot password

  const forgotPassword = document.createElement("button");

  forgotPassword.type = "button";
  forgotPassword.id = "forgotPassword";
  forgotPassword.className = "auth-link";
  forgotPassword.textContent = "Forgot password?";

  loginForm.insertBefore(forgotPassword, loginButton);

  // Confirm password

  const confirmPassword = document.createElement("input");

  confirmPassword.type = "password";
  confirmPassword.id = "confirmPassword";
  confirmPassword.placeholder = "Confirm password";
  confirmPassword.required = true;
  confirmPassword.autocomplete = "new-password";

  signupForm.insertBefore(confirmPassword, signupButton);

  // Family relationship

  const relationship = document.createElement("select");

  relationship.id = "signupRelationship";

  const relationships = [
    ["", "Family relationship (optional)"],
    ["Father", "Father"],
    ["Mother", "Mother"],
    ["Son", "Son"],
    ["Daughter", "Daughter"],
    ["Brother", "Brother"],
    ["Sister", "Sister"],
    ["Grandfather", "Grandfather"],
    ["Grandmother", "Grandmother"],
    ["Uncle", "Uncle"],
    ["Aunt", "Aunt"],
    ["Cousin", "Cousin"],
    ["Other", "Other"]
  ];

  relationships.forEach(([value, label]) => {

    const option = document.createElement("option");

    option.value = value;
    option.textContent = label;

    relationship.appendChild(option);

  });

  signupForm.insertBefore(relationship, signupButton);

  // Password strength

  const strength = document.createElement("p");

  strength.id = "passwordStrength";

  signupForm.insertBefore(strength, signupButton);

  // Show/hide password

  function addPasswordToggle(input) {

    const button = document.createElement("button");

    button.type = "button";
    button.className = "password-toggle";
    button.textContent = "Show";

    button.addEventListener("click", () => {

      const visible = input.type === "password";

      input.type = visible ? "text" : "password";

      button.textContent = visible ? "Hide" : "Show";

    });

    input.insertAdjacentElement("afterend", button);

  }

  addPasswordToggle(loginPassword);
  addPasswordToggle(signupPassword);
  addPasswordToggle(confirmPassword);

  return {
    rememberMe,
    forgotPassword,
    confirmPassword,
    relationship,
    strength
  };

}

const extra = createExtraFeatures();


// ========================================
// PASSWORD STRENGTH
// ========================================

function calculatePasswordStrength(password) {

  let score = 0;

  if (password.length >= 8) score++;
  if (password.length >= 12) score++;

  if (/[a-z]/.test(password)) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^a-zA-Z0-9]/.test(password)) score++;

  if (score <= 2) {
    return { label: "Weak", color: "#dc3545" };
  }

  if (score <= 4) {
    return { label: "Medium", color: "#e6a23c" };
  }

  return { label: "Strong", color: "#128c7e" };

}

signupPassword.addEventListener("input", () => {

  const password = signupPassword.value;

  if (!password) {
    extra.strength.textContent = "";
    return;
  }

  const result = calculatePasswordStrength(password);

  extra.strength.textContent =
    `Password strength: ${result.label}`;

  extra.strength.style.color = result.color;

});


// ========================================
// FORM LOADING
// ========================================

function setFormLoading(form, loading, text) {

  const buttons = form.querySelectorAll(
    'button[type="submit"]'
  );

  buttons.forEach(button => {

    if (loading) {

      if (!button.dataset.originalText) {
        button.dataset.originalText = button.textContent;
      }

      button.disabled = true;
      button.textContent = text;

    } else {

      button.disabled = false;

      if (button.dataset.originalText) {
        button.textContent = button.dataset.originalText;
      }

    }

  });

}


// ========================================
// FIRESTORE USER PROFILE
// ========================================

async function createOrUpdateUserProfile(user, options = {}) {

  const userRef = doc(db, "users", user.uid);

  const snapshot = await getDoc(userRef);

  const existing = snapshot.exists()
    ? snapshot.data()
    : null;

  const profile = {

    email: user.email || "",

    status: "online",

    lastLogin: serverTimestamp(),

    lastSeen: serverTimestamp()

  };

  if (!existing) {

    Object.assign(profile, {

      name:
        options.name ||
        user.displayName ||
        user.email?.split("@")[0] ||
        "Family Member",

      photoURL: user.photoURL || null,

      relationship: options.relationship || null,

      familyId: null,

      role: "member",

      createdAt: serverTimestamp(),

      lastLogout: null

    });

  }

  await setDoc(userRef, profile, { merge: true });

  return userRef;

}


// ========================================
// LOGIN
// ========================================

loginForm.addEventListener("submit", async event => {

  event.preventDefault();

  if (loginInProgress) return;

  const email = normalizeEmail(loginEmail.value);
  const password = loginPassword.value;

  const emailError = validateEmail(email);

  if (emailError) {
    showMessage(emailError);
    return;
  }

  const passwordError = validatePassword(password);

  if (passwordError) {
    showMessage(passwordError);
    return;
  }

  loginInProgress = true;

  setFormLoading(loginForm, true, "Logging in...");

  try {

    showMessage("Signing you in...", "loading");

    await setPersistence(
      auth,
      extra.rememberMe.checked
        ? browserLocalPersistence
        : browserSessionPersistence
    );

    const credential = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = credential.user;

    await reload(user);

    if (CONFIG.requireEmailVerification && !user.emailVerified) {

      try {
        await sendEmailVerification(user);
      } finally {
        await signOut(auth);
      }

      showMessage(
        "Please verify your email before logging in.",
        "info"
      );

      return;
    }

    await createOrUpdateUserProfile(user);

    showMessage("Login successful!", "success");

    window.location.replace(CONFIG.dashboard);

  } catch (error) {

    console.error("LOGIN ERROR:", error);

    showMessage(getFirebaseError(error));

  } finally {

    loginInProgress = false;

    setFormLoading(loginForm, false);

  }

});


// ========================================
// SIGNUP
// ========================================

signupForm.addEventListener("submit", async event => {

  event.preventDefault();

  if (signupInProgress) return;

  const name = signupName.value.trim();
  const email = normalizeEmail(signupEmail.value);
  const password = signupPassword.value;

  const confirmation = extra.confirmPassword.value;

  const relationship = extra.relationship.value;

  if (!name) {
    showMessage("Please enter your name.");
    return;
  }

  if (name.length > 80) {
    showMessage("Your name is too long.");
    return;
  }

  const emailError = validateEmail(email);

  if (emailError) {
    showMessage(emailError);
    return;
  }

  const passwordError = validatePassword(password);

  if (passwordError) {
    showMessage(passwordError);
    return;
  }

  if (password !== confirmation) {
    showMessage("Your passwords do not match.");
    return;
  }

  signupInProgress = true;

  setFormLoading(signupForm, true, "Creating account...");

  try {

    showMessage("Creating your family account...", "loading");

    const credential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = credential.user;

    await createOrUpdateUserProfile(user, {
      name,
      relationship
    });

    await sendEmailVerification(user);

    await signOut(auth);

    signupForm.reset();

    extra.strength.textContent = "";

    showMessage(
      "Account created! Please verify your email before logging in.",
      "success"
    );

  } catch (error) {

    console.error("SIGNUP ERROR:", error);

    showMessage(getFirebaseError(error));

  } finally {

    signupInProgress = false;

    setFormLoading(signupForm, false);

  }

});


// ========================================
// FORGOT PASSWORD
// ========================================

extra.forgotPassword.addEventListener("click", async () => {

  const email = normalizeEmail(loginEmail.value);

  const emailError = validateEmail(email);

  if (emailError) {

    showMessage("Enter your email in the login field first.");

    loginEmail.focus();

    return;

  }

  try {

    extra.forgotPassword.disabled = true;

    showMessage("Sending reset email...", "loading");

    await sendPasswordResetEmail(auth, email);

    showMessage(
      "If an account exists for this email, password reset instructions will be sent.",
      "success"
    );

  } catch (error) {

    console.error("RESET ERROR:", error);

    showMessage(getFirebaseError(error));

  } finally {

    extra.forgotPassword.disabled = false;

  }

});


// ========================================
// SWITCH LOGIN / SIGNUP
// ========================================

showSignup.addEventListener("click", event => {

  event.preventDefault();

  const signupVisible =
    window.getComputedStyle(signupForm).display !== "none";

  if (!signupVisible) {

    loginForm.style.display = "none";
    signupForm.style.display = "flex";

    formTitle.textContent = "Create your account";

    switchText.textContent = "Already have an account?";

    showSignup.textContent = "Login";

  } else {

    signupForm.style.display = "none";
    loginForm.style.display = "flex";

    formTitle.textContent = "Welcome back!";

    switchText.textContent = "Don't have an account?";

    showSignup.textContent = "Sign up";

  }

  showMessage("", "info");

});


// ========================================
// AUTHENTICATION STATE
// ========================================

let authInitialized = false;

onAuthStateChanged(auth, user => {

  if (!authInitialized) {

    authInitialized = true;

    if (user && user.emailVerified) {

      if (!loginInProgress && !signupInProgress) {
        window.location.replace(CONFIG.dashboard);
      }

    }

  }

});


// ========================================
// FIREBASE ERROR HANDLER
// ========================================

function getFirebaseError(error) {

  const messages = {

    "auth/invalid-email":
      "Please enter a valid email address.",

    "auth/email-already-in-use":
      "This email is already registered. Try logging in.",

    "auth/weak-password":
      "Your password is too weak.",

    "auth/invalid-credential":
      "Incorrect email or password.",

    "auth/user-not-found":
      "No account was found with this email.",

    "auth/wrong-password":
      "Incorrect email or password.",

    "auth/user-disabled":
      "This account has been disabled.",

    "auth/too-many-requests":
      "Too many attempts. Please wait and try again.",

    "auth/network-request-failed":
      "Network error. Check your internet connection.",

    "auth/operation-not-allowed":
      "Email authentication is not enabled in Firebase.",

    "auth/requires-recent-login":
      "Please log in again to continue.",

    "auth/expired-action-code":
      "This link has expired.",

    "auth/invalid-action-code":
      "This link is invalid or has already been used.",

    "auth/quota-exceeded":
      "Email sending limit reached.",

    "permission-denied":
      "Database permission denied. Check your Firestore rules.",

    "unavailable":
      "Database temporarily unavailable.",

    "unauthenticated":
      "Your session is invalid. Please log in again."

  };

  const code = error?.code || "";

  console.error("Firebase error code:", code);

  if (messages[code]) {
    return messages[code];
  }

  if (code.endsWith("/permission-denied")) {
    return messages["permission-denied"];
  }

  if (code.endsWith("/unavailable")) {
    return messages["unavailable"];
  }

  return "Something went wrong. Please try again later.";

}


// ========================================
// END OF AUTH.JS
// ========================================
