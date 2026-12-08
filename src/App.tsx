import { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import { auth, db, testConnection } from './lib/firebase';
import { handleFirestoreError, OperationType } from './lib/firestoreError';
import { syncUserPrivateProfile } from './lib/storeService';
import { UserMembership } from './types/inventory';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginScreen } from './components/LoginScreen';
import { StoreOnboarding } from './components/StoreOnboarding';
import { InventoryWorkspace } from './components/InventoryWorkspace';

function AppRoot() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [memberships, setMemberships] = useState<UserMembership[]>([]);
  const [membershipsLoaded, setMembershipsLoaded] = useState(false);
  const [activeStoreId, setActiveStoreId] = useState<string | null>(null);
  const [showOnboardingOverride, setShowOnboardingOverride] = useState(false);

  useEffect(() => {
    void testConnection();
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void syncUserPrivateProfile(nextUser);
      } else {
        setMemberships([]);
        setMembershipsLoaded(false);
        setActiveStoreId(null);
        setShowOnboardingOverride(false);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    const path = `users/${user.uid}/memberships`;
    const q = query(collection(db, 'users', user.uid, 'memberships'), limit(20));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => d.data() as UserMembership);
        setMemberships(list);
        setMembershipsLoaded(true);
        if (list.length > 0) {
          setActiveStoreId((prev) =>
            prev && list.some((m) => m.storeId === prev) ? prev : list[0].storeId
          );
        } else {
          setActiveStoreId(null);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsubscribe;
  }, [authReady, user]);

  if (!authReady || (user && !membershipsLoaded)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-slate-900 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-600">กำลังเชื่อมต่อระบบคลังสินค้า...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  if (showOnboardingOverride || memberships.length === 0 || !activeStoreId) {
    return (
      <StoreOnboarding
        user={user}
        onStoreCreated={(newStoreId) => {
          setActiveStoreId(newStoreId);
          setShowOnboardingOverride(false);
        }}
      />
    );
  }

  return (
    <InventoryWorkspace
      user={user}
      memberships={memberships}
      activeStoreId={activeStoreId}
      onSelectStore={(id) => setActiveStoreId(id)}
      onCreateAnotherStore={() => setShowOnboardingOverride(true)}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppRoot />
    </ErrorBoundary>
  );
}
