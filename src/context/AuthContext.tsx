import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  signInWithPopup, 
  signOut as firebaseSignOut, 
  onAuthStateChanged, 
  User as FirebaseUser 
} from 'firebase/auth';
import { auth, googleProvider, db } from '../firebase';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { UserProfile, UserRole } from '../types';

interface AuthContextType {
  currentUser: UserProfile | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  roles: UserRole[];
  isAdmin: boolean;
  isTenant: boolean;
  hasBothRoles: boolean;
  activeDashboard: 'admin' | 'tenant';
  setActiveDashboard: (dash: 'admin' | 'tenant') => void;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  activateSecretVerification: (mode: 'admin' | 'admin-tenant') => Promise<boolean>;
  updateUserProfile: (updates: Partial<UserProfile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const LOCAL_STORAGE_USER_KEY = 'bilo_properties_user_v2';
const ACTIVE_DASHBOARD_KEY = 'bilo_active_dashboard_v2';

const DEFAULT_ROLES: UserRole[] = [];

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Read saved user state from local storage
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_USER_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Error reading cached user', e);
    }
    return null;
  });

  // Track which view ('admin' | 'tenant') is active when user has both roles
  const [activeDashboard, setActiveDashboardState] = useState<'admin' | 'tenant'>(() => {
    try {
      const savedDash = localStorage.getItem(ACTIVE_DASHBOARD_KEY);
      if (savedDash === 'tenant' || savedDash === 'admin') return savedDash;
    } catch (e) {}
    return 'admin';
  });

  const setActiveDashboard = (dash: 'admin' | 'tenant') => {
    setActiveDashboardState(prev => {
      if (prev === dash) return prev;
      try {
        localStorage.setItem(ACTIVE_DASHBOARD_KEY, dash);
      } catch (e) {}
      return dash;
    });
  };

  // Sync with Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        try {
          const userDocRef = doc(db, 'users', fbUser.uid);
          const docSnap = await getDoc(userDocRef);

          let userRoles: UserRole[] = ['tenant']; // New users default strictly to tenant

          // Automatically elevate owner/developer email to both admin and tenant
          if (fbUser.email === 'bakayise.developers@gmail.com') {
            userRoles = ['admin', 'tenant'];
          } else if (docSnap.exists() && docSnap.data().roles) {
            userRoles = docSnap.data().roles as UserRole[];
          } else if (docSnap.exists() && docSnap.data().role) {
            userRoles = [docSnap.data().role as UserRole];
          }

          const profile: UserProfile = {
            id: fbUser.uid,
            email: fbUser.email || '',
            displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'User',
            photoURL: fbUser.photoURL || undefined,
            roles: userRoles,
            role: userRoles.includes('admin') ? 'admin' : 'tenant',
            createdAt: docSnap.exists() ? docSnap.data().createdAt || new Date().toISOString() : new Date().toISOString(),
          };

          setCurrentUser(prev => {
            if (
              prev &&
              prev.id === profile.id &&
              prev.email === profile.email &&
              prev.role === profile.role &&
              prev.roles?.length === profile.roles?.length &&
              prev.roles.every(r => profile.roles.includes(r))
            ) {
              return prev;
            }
            return profile;
          });

          try {
            localStorage.setItem(LOCAL_STORAGE_USER_KEY, JSON.stringify(profile));
          } catch (e) {}

          // Determine initial active dashboard
          if (userRoles.includes('admin') && !userRoles.includes('tenant')) {
            setActiveDashboard('admin');
          } else if (userRoles.includes('tenant') && !userRoles.includes('admin')) {
            setActiveDashboard('tenant');
          }

          // Sync to Firestore
          try {
            await setDoc(userDocRef, profile, { merge: true });
          } catch (e) {
            console.warn('Firestore user profile sync warning', e);
          }
        } catch (err) {
          console.warn('Error fetching Firestore user profile', err);
        }
      } else {
        // If not logged into Firebase, check if we have cached user or stay logged out
        const saved = localStorage.getItem(LOCAL_STORAGE_USER_KEY);
        if (!saved) {
          setCurrentUser(null);
        }
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Google Sign-In with popup
  const signInWithGoogle = async () => {
    setLoading(true);
    try {
      const res = await signInWithPopup(auth, googleProvider);
      const fbUser = res.user;

      // Check if user already exists in Firestore
      const userDocRef = doc(db, 'users', fbUser.uid);
      const snap = await getDoc(userDocRef);

      let userRoles: UserRole[] = ['tenant']; // default is tenant
      if (fbUser.email === 'bakayise.developers@gmail.com') {
        userRoles = ['admin', 'tenant'];
      } else if (snap.exists() && snap.data().roles) {
        userRoles = snap.data().roles as UserRole[];
      }

      const profile: UserProfile = {
        id: fbUser.uid,
        email: fbUser.email || '',
        displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'User',
        photoURL: fbUser.photoURL || undefined,
        roles: userRoles,
        role: userRoles.includes('admin') ? 'admin' : 'tenant',
        createdAt: snap.exists() ? snap.data().createdAt : new Date().toISOString(),
      };

      setCurrentUser(profile);
      try {
        localStorage.setItem(LOCAL_STORAGE_USER_KEY, JSON.stringify(profile));
      } catch (e) {}

      // Route immediately based on roles
      if (userRoles.includes('admin') && !userRoles.includes('tenant')) {
        setActiveDashboard('admin');
      } else if (userRoles.includes('tenant') && !userRoles.includes('admin')) {
        setActiveDashboard('tenant');
      } else {
        // has both: default to admin
        setActiveDashboard('admin');
      }

      await setDoc(userDocRef, profile, { merge: true });
    } catch (error: any) {
      console.warn('Firebase Google Auth error:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  // Sign out
  const signOut = async () => {
    try {
      await firebaseSignOut(auth);
    } catch (e) {
      console.warn('Sign out error', e);
    }
    setCurrentUser(null);
    try {
      localStorage.removeItem(LOCAL_STORAGE_USER_KEY);
      localStorage.removeItem(ACTIVE_DASHBOARD_KEY);
    } catch (e) {}
  };

  // Secret verification activation (/admin-verification or /admin-tenant-verification)
  const activateSecretVerification = async (mode: 'admin' | 'admin-tenant'): Promise<boolean> => {
    if (!currentUser) return false;

    const newRoles: UserRole[] = mode === 'admin' ? ['admin'] : ['admin', 'tenant'];
    const currentRoles = currentUser.roles || [];
    const hasSameRoles = newRoles.length === currentRoles.length && newRoles.every(r => currentRoles.includes(r));
    if (hasSameRoles && activeDashboard === 'admin') {
      return true;
    }

    const updatedUser: UserProfile = {
      ...currentUser,
      roles: newRoles,
      role: 'admin',
    };

    setCurrentUser(updatedUser);
    setActiveDashboard('admin');

    try {
      localStorage.setItem(LOCAL_STORAGE_USER_KEY, JSON.stringify(updatedUser));
    } catch (e) {}

    try {
      await updateDoc(doc(db, 'users', currentUser.id), {
        roles: newRoles,
        role: 'admin',
      });
    } catch (e) {
      console.warn('Firestore role update note:', e);
    }

    return true;
  };

  // Update profile
  const updateUserProfile = async (updates: Partial<UserProfile>) => {
    if (!currentUser) return;
    const updated = { ...currentUser, ...updates };
    setCurrentUser(updated);
    try {
      localStorage.setItem(LOCAL_STORAGE_USER_KEY, JSON.stringify(updated));
      await updateDoc(doc(db, 'users', currentUser.id), updates);
    } catch (e) {
      console.warn('Firestore profile update warning', e);
    }
  };

  const userRoles = currentUser?.roles || DEFAULT_ROLES;
  const isAdmin = userRoles.includes('admin');
  const isTenant = userRoles.includes('tenant');
  const hasBothRoles = isAdmin && isTenant;

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        firebaseUser,
        loading,
        roles: userRoles,
        isAdmin,
        isTenant,
        hasBothRoles,
        activeDashboard,
        setActiveDashboard,
        signInWithGoogle,
        signOut,
        activateSecretVerification,
        updateUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
