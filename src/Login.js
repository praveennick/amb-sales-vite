import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { auth } from "./firebase";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  onAuthStateChanged,
} from "firebase/auth";
import { ThemeButton } from "./components/common/Theme";
import { FcGoogle } from "react-icons/fc";
import { adminEmails } from "./adminEmails";
import ToastHandler from "./components/common/ToastHandler";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        console.log("User is signed in:", user);
        // Check if the user is an admin
        if (adminEmails.includes(user.email)) {
          navigate("/dashboard");
        } else {
          navigate("/shopSelection");
        }
      } else {
        console.log("No user is signed in");
      }
    });

    return unsubscribe;
  }, [navigate]);

  const signInWithGoogle = (e) => {
    e.preventDefault();
    const provider = new GoogleAuthProvider();
    signInWithPopup(auth, provider).catch((error) => {
      // Show a more accurate error message
      if (error.code === "auth/popup-closed-by-user") {
        ToastHandler.error("Google sign-in was cancelled.");
      } else if (error.code === "auth/account-exists-with-different-credential") {
        ToastHandler.error("Account exists with a different credential.");
      } else {
        ToastHandler.error("Google sign-in failed.");
      }
      console.error("Error during sign-in with Google:", error);
    });

  };

  const signInWithEmail = (e) => {
    e.preventDefault();
    signInWithEmailAndPassword(auth, email, password).catch((error) => {
      if (error.code === "auth/user-not-found") {
        ToastHandler.error("No user found with this email.");
      } else if (error.code === "auth/wrong-password") {
        ToastHandler.error("Incorrect password.");
      } else {
        ToastHandler.error("Sign-in failed.");
      }
      console.error("Error during sign-in with Email:", error);
    });

  };

  return (
    <main className="amb-login">
      <section className="amb-login-brand">
        <div className="amb-brand"><span className="amb-logo">A.</span><div><strong>AMB Sales</strong><small>Operations workspace</small></div></div>
        <div><h1>Every store.<br/>One clear view.</h1><p>Daily sales, expenses and stock in one workspace.</p></div>
        <div className="amb-login-stores">{["The Juice Hut", "Bubble Tea N Cotton Candy", "Coffee N Candy"].map(name => <div key={name}>{name}<span>Store workspace</span></div>)}</div>
      </section>
      <section className="amb-login-right">
        <div className="amb-login-theme"><ThemeButton /></div>
        <div className="amb-login-form">
          <h2>Sign in</h2><p>Welcome back. Sign in to your workspace.</p>
          <form onSubmit={signInWithEmail}>
            <label className="amb-field">Email address<input type="email" autoComplete="email" required value={email} placeholder="you@company.com" onChange={e => setEmail(e.target.value)} /></label>
            <label className="amb-field">Password<input type="password" autoComplete="current-password" required value={password} placeholder="Enter password" onChange={e => setPassword(e.target.value)} /></label>
            <button type="submit" className="amb-button primary">Sign in</button>
            <div className="amb-or">or</div>
            <button type="button" className="amb-button" onClick={signInWithGoogle}><FcGoogle/> Continue with Google</button>
          </form>
          <small>Access is available to authorized team members.</small>
        </div>
      </section>
    </main>
  );
};
export default Login;
