import { signInWithPopup, signOut } from "firebase/auth";
import { auth, googleProvider } from "../../utils/firebase";
import api from "../../utils/axios";
import { useDispatch, useSelector } from "react-redux";
import { useCallback, useState } from "react";
import { setAuthChecked, setUserdata } from "../redux/userSlice";

// Change these paths if your components are located somewhere else
import SideBar from "../components/SideBar";
import ChatArea from "../components/ChatArea";
import Artifact from "../components/Artifact";
import LandingPage from "../components/LandingPage";
import { LoaderCircle } from "lucide-react";
import BillingPage from "./BillingPage";

function Home() {
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [artifactPanelOpen, setArtifactPanelOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [billingOpen, setBillingOpen] = useState(false);
  const { userData, authChecked } = useSelector((state) => state.user);
  const artifacts = useSelector((state) => state.message.artifacts);
  const dispatch = useDispatch();
  const openArtifacts = useCallback(() => setArtifactPanelOpen(true), []);
  const closeMobileMenu = useCallback(() => setMobileMenuOpen(false), []);

  const handleLogin = async (token) => {
    const { data } = await api.post("/api/auth/login", { token });
    if (!data || !(data._id || data.id || data.userID)) {
      throw new Error("The server did not return a user session.");
    }
    dispatch(setUserdata(data));
    dispatch(setAuthChecked(true));
    return data;
  };

  const handleGoogleLogout = async () => {
    try {
      if (userData) {
        await api.post("/api/auth/logout");
      }
    } catch (error) {
      console.error("Backend logout failed:", error);
    }

    try {
      if (auth) {
        await signOut(auth);
      }
    } catch (error) {
      console.error("Firebase logout failed:", error);
    }

    dispatch(setUserdata(null));
    dispatch(setAuthChecked(true));
  };

  const googleLogin = async () => {
    if (isLoggingIn) return;

    setIsLoggingIn(true);
    setLoginError("");

    try {
      if (!auth || !googleProvider) {
        throw new Error("Google auth is not initialized.");
      }

      const result = await signInWithPopup(auth, googleProvider);
      const user = result?.user;

      if (!user) {
        throw new Error("Google sign-in did not return a user.");
      }

      const token = await user.getIdToken();

      if (!token) {
        throw new Error("No Firebase ID token returned from Google sign-in.");
      }

      const data = await handleLogin(token);

      if (!data) {
        throw new Error(
          "Google login failed because the backend did not return a session."
        );
      }
    } catch (error) {
      const firebaseErrors = {
        "auth/unauthorized-domain":
          "This site is not authorized for Google sign-in. Add its hostname in Firebase Authentication settings.",
        "auth/popup-blocked":
          "Your browser blocked the Google sign-in popup. Allow popups and try again.",
        "auth/popup-closed-by-user":
          "The Google sign-in window was closed before sign-in completed.",
        "auth/operation-not-allowed":
          "Google sign-in is disabled for this Firebase project.",
        "auth/invalid-api-key":
          "Firebase configuration is invalid. Check the frontend Firebase API key.",
        "auth/network-request-failed":
          "A network error interrupted Google sign-in. Check your connection and try again.",
      };
      const message =
        firebaseErrors[error?.code] ||
        error?.response?.data?.message ||
        error?.message ||
        "Google sign-in failed. Please try again.";

      console.error("Google login failed:", message);
      setLoginError(message);
      if (error?.code?.startsWith("auth/")) {
        await signOut(auth).catch((signOutError) => {
          console.warn("Could not clear the failed Firebase login:", signOutError);
        });
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080b14] text-slate-300">
        <div className="flex items-center gap-3 text-sm">
          <LoaderCircle size={18} className="animate-spin text-indigo-300" />
          Loading CortexAI...
        </div>
      </div>
    );
  }

  if (!userData) {
    return (
      <LandingPage
        onLogin={googleLogin}
        isLoggingIn={isLoggingIn}
        loginError={loginError}
      />
    );
  }

  return (
    <div className="relative flex h-[100dvh] w-full overflow-hidden bg-[#0d0f14] text-white">
      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={closeMobileMenu}
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
        />
      )}
      <SideBar
        onGoogleLogin={googleLogin}
        onGoogleLogout={handleGoogleLogout}
        onOpenBilling={() => {
          setBillingOpen(true);
          closeMobileMenu();
        }}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={closeMobileMenu}
      />
      {billingOpen ? (
        <BillingPage onClose={() => setBillingOpen(false)} />
      ) : (
        <ChatArea
          artifactPanelOpen={artifactPanelOpen}
          onOpenArtifacts={openArtifacts}
          onOpenMenu={() => setMobileMenuOpen(true)}
        />
      )}
      {!billingOpen && artifactPanelOpen && artifacts.length > 0 && (
        <Artifact onClose={() => setArtifactPanelOpen(false)} />
      )}

    </div>
  );
}

export default Home;