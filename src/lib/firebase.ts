import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  FREE_DAILY_CREDITS,
  PRO_DAILY_LIMIT_CAP,
  getTodayDateString,
  type ChatMessage,
  type ChatSession,
  type PlanSegment,
  type PlanTier,
  type ProductId,
  type ProviderId,
  type StudentDiscount,
  type SubscriptionRequest,
  type UsageLog,
  type UserProfile,
} from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function makeSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export function formatAuthError(error: unknown, providerLabel: string): string {
  const code = (error as { code?: string })?.code || '';
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in window was closed before finishing.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Browser blocked the sign-in popup. Please allow popups for this site and try again.';
  }
  if (code === 'auth/operation-not-allowed' || code === 'auth/unsupported-provider') {
    return `${providerLabel} sign-in requires enabling ${providerLabel} under Firebase Console → Authentication → Sign-in method. Google sign-in is ready right now.`;
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid email or password. Please double-check your details and try again.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Switch to Sign In instead.';
  }
  if (code === 'auth/weak-password') {
    return 'Password should be at least 6 characters long.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This preview domain is not yet authorized in Firebase Authentication settings.';
  }
  return error instanceof Error ? error.message : 'Authentication failed. Please try again.';
}

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signInWithEmail(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function signUpWithEmail(name: string, email: string, password: string) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (name.trim()) {
    await updateProfile(cred.user, { displayName: name.trim().slice(0, 120) });
  }
  return cred;
}

export async function logOutUser() {
  return signOut(auth);
}

export const BOOTSTRAPPED_ADMIN_EMAIL = 'nexmindai713@gmail.com';

export function isBootstrappedAdmin(user: User | null): boolean {
  return Boolean(user && user.emailVerified && user.email === BOOTSTRAPPED_ADMIN_EMAIL);
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const ref = doc(db, 'users', user.uid);
  const path = `users/${user.uid}`;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      const today = getTodayDateString();
      if (data.lastUsageDate !== today) {
        await updateDoc(ref, {
          creditsUsedToday: 0,
          lastUsageDate: today,
          updatedAt: serverTimestamp(),
        });
        return { ...data, creditsUsedToday: 0, lastUsageDate: today };
      }
      return data;
    }

    const providerId = user.providerData?.[0]?.providerId || 'password';
    const displayName = (user.displayName || user.email?.split('@')[0] || 'Explorer').slice(0, 120);
    const payload: Record<string, unknown> = {
      uid: user.uid,
      email: (user.email || '').slice(0, 254),
      displayName,
      role: 'user',
      planSegment: 'student' as PlanSegment,
      planTier: 'free' as PlanTier,
      studentDiscount: 'none' as StudentDiscount,
      creditsUsedToday: 0,
      creditsLimitDaily: FREE_DAILY_CREDITS,
      totalRequests: 0,
      lastUsageDate: getTodayDateString(),
      preferredLanguage: 'en',
      authProvider: providerId.slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (user.photoURL && user.photoURL.length <= 500) {
      payload.photoURL = user.photoURL;
    }
    await setDoc(ref, payload);
    const created = await getDoc(ref);
    return created.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: Partial<Pick<UserProfile, 'displayName' | 'preferredLanguage' | 'planSegment' | 'studentDiscount'>>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (typeof updates.displayName === 'string') {
      payload.displayName = updates.displayName.trim().slice(0, 120) || 'Explorer';
    }
    if (typeof updates.preferredLanguage === 'string') {
      payload.preferredLanguage = updates.preferredLanguage.slice(0, 32);
    }
    if (updates.planSegment === 'student' || updates.planSegment === 'professional') {
      payload.planSegment = updates.planSegment;
    }
    if (
      updates.studentDiscount === 'none' ||
      updates.studentDiscount === 'school' ||
      updates.studentDiscount === 'college'
    ) {
      payload.studentDiscount = updates.studentDiscount;
    }
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordAIUsage(params: {
  user: User;
  profile: UserProfile;
  productId: ProductId;
  provider: ProviderId;
  language: string;
  hasImage: boolean;
}): Promise<{ creditsUsedToday: number; totalRequests: number; lastUsageDate: string }> {
  const { user, profile, productId, provider, language, hasImage } = params;
  const today = getTodayDateString();
  const nextCreditsUsed = profile.lastUsageDate === today ? profile.creditsUsedToday + 1 : 1;
  const nextTotal = (profile.totalRequests || 0) + 1;
  const logId = makeSafeId('log');

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', user.uid), {
      creditsUsedToday: nextCreditsUsed,
      totalRequests: nextTotal,
      lastUsageDate: today,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'usageLogs', logId), {
      userId: user.uid,
      productId,
      planTier: profile.planTier,
      provider,
      language: language.slice(0, 32),
      hasImage,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return { creditsUsedToday: nextCreditsUsed, totalRequests: nextTotal, lastUsageDate: today };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function listUserChats(uid: string, productId?: ProductId): Promise<ChatSession[]> {
  const path = 'chats';
  try {
    const constraints = productId
      ? [where('userId', '==', uid), where('productId', '==', productId), orderBy('updatedAt', 'desc'), limit(30)]
      : [where('userId', '==', uid), orderBy('updatedAt', 'desc'), limit(30)];
    const snap = await getDocs(query(collection(db, path), ...constraints));
    return snap.docs.map((d) => d.data() as ChatSession);
  } catch (error) {
    // Fallback without orderBy if composite index hasn't been created yet
    const msg = error instanceof Error ? error.message : '';
    if (/index/i.test(msg)) {
      const fallbackConstraints = productId
        ? [where('userId', '==', uid), where('productId', '==', productId), limit(30)]
        : [where('userId', '==', uid), limit(30)];
      const snap = await getDocs(query(collection(db, path), ...fallbackConstraints));
      return snap.docs
        .map((d) => d.data() as ChatSession)
        .sort((a, b) => {
          const ta = (a.updatedAt as { seconds?: number })?.seconds || 0;
          const tb = (b.updatedAt as { seconds?: number })?.seconds || 0;
          return tb - ta;
        });
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createChatSession(params: {
  uid: string;
  productId: ProductId;
  title: string;
  language: string;
}): Promise<ChatSession> {
  const id = makeSafeId('chat');
  const path = `chats/${id}`;
  const cleanTitle = params.title.trim().slice(0, 140) || 'New conversation';
  try {
    await setDoc(doc(db, 'chats', id), {
      id,
      userId: params.uid,
      productId: params.productId,
      title: cleanTitle,
      language: params.language.slice(0, 32),
      messageCount: 0,
      lastMessagePreview: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      userId: params.uid,
      productId: params.productId,
      title: cleanTitle,
      language: params.language,
      messageCount: 0,
      lastMessagePreview: '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteChatSession(chatId: string): Promise<void> {
  const path = `chats/${chatId}`;
  try {
    await deleteDoc(doc(db, 'chats', chatId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listChatMessages(chatId: string): Promise<ChatMessage[]> {
  const path = `chats/${chatId}/messages`;
  try {
    const q = query(collection(db, 'chats', chatId, 'messages'), orderBy('createdAt', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ChatMessage, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveChatExchange(params: {
  chatId: string;
  uid: string;
  currentMessageCount: number;
  titleIfFirst?: string;
  language: string;
  userText: string;
  userHasImage: boolean;
  userImageMimeType?: string;
  assistantText: string;
  modelUsed: string;
}): Promise<void> {
  const path = `chats/${params.chatId}/messages`;
  const userMsgId = makeSafeId('msg');
  const aiMsgId = makeSafeId('msg');
  const safeUserText = params.userText.trim().slice(0, 16000) || '[Image prompt]';
  const safeAiText = params.assistantText.trim().slice(0, 16000) || 'Response received.';

  try {
    const batch = writeBatch(db);
    const userPayload: Record<string, unknown> = {
      userId: params.uid,
      role: 'user',
      text: safeUserText,
      hasImage: params.userHasImage,
      language: params.language.slice(0, 32),
      createdAt: serverTimestamp(),
    };
    if (params.userHasImage && params.userImageMimeType) {
      userPayload.imageMimeType = params.userImageMimeType.slice(0, 64);
    }

    batch.set(doc(db, 'chats', params.chatId, 'messages', userMsgId), userPayload);
    batch.set(doc(db, 'chats', params.chatId, 'messages', aiMsgId), {
      userId: params.uid,
      role: 'assistant',
      text: safeAiText,
      hasImage: false,
      modelUsed: params.modelUsed.slice(0, 64),
      language: params.language.slice(0, 32),
      createdAt: serverTimestamp(),
    });

    const chatUpdate: Record<string, unknown> = {
      language: params.language.slice(0, 32),
      messageCount: params.currentMessageCount + 2,
      lastMessagePreview: safeAiText.replace(/\s+/g, ' ').slice(0, 230),
      updatedAt: serverTimestamp(),
    };
    if (params.titleIfFirst) {
      chatUpdate.title = params.titleIfFirst.trim().slice(0, 140);
    }
    batch.update(doc(db, 'chats', params.chatId), chatUpdate);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createSubscriptionRequest(params: {
  user: User;
  profile: UserProfile;
  segment: PlanSegment;
  planTier: Exclude<PlanTier, 'free'>;
  studentDiscount: StudentDiscount;
  effectivePriceInr: number;
  institutionName?: string;
}): Promise<SubscriptionRequest> {
  const id = makeSafeId('sub');
  const path = `subscriptionRequests/${id}`;
  try {
    const payload: Record<string, unknown> = {
      userId: params.user.uid,
      userEmail: (params.user.email || params.profile.email || '').slice(0, 254),
      userName: (params.profile.displayName || params.user.displayName || 'User').slice(0, 120),
      segment: params.segment,
      planTier: params.planTier,
      studentDiscount: params.studentDiscount,
      effectivePriceInr: params.effectivePriceInr,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (params.institutionName?.trim()) {
      payload.institutionName = params.institutionName.trim().slice(0, 160);
    }
    await setDoc(doc(db, 'subscriptionRequests', id), payload);
    return {
      id,
      userId: params.user.uid,
      userEmail: String(payload.userEmail),
      userName: String(payload.userName),
      segment: params.segment,
      planTier: params.planTier,
      studentDiscount: params.studentDiscount,
      effectivePriceInr: params.effectivePriceInr,
      institutionName: params.institutionName?.trim(),
      status: 'pending',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listUserSubscriptionRequests(uid: string): Promise<SubscriptionRequest[]> {
  const path = 'subscriptionRequests';
  try {
    const q = query(collection(db, path), where('userId', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SubscriptionRequest, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAdminDashboardData(): Promise<{
  users: UserProfile[];
  requests: SubscriptionRequest[];
  usageLogs: UsageLog[];
}> {
  try {
    const [usersSnap, reqSnap, logsSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(100))),
      getDocs(query(collection(db, 'subscriptionRequests'), limit(100))),
      getDocs(query(collection(db, 'usageLogs'), limit(250))),
    ]);
    return {
      users: usersSnap.docs.map((d) => d.data() as UserProfile),
      requests: reqSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<SubscriptionRequest, 'id'>),
      })),
      usageLogs: logsSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<UsageLog, 'id'>),
      })),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_dashboard');
  }
}

export async function adminUpdateUserPlan(params: {
  uid: string;
  planTier: PlanTier;
  planSegment: PlanSegment;
  studentDiscount: StudentDiscount;
  resetCredits?: boolean;
}): Promise<void> {
  const path = `users/${params.uid}`;
  try {
    const payload: Record<string, unknown> = {
      planTier: params.planTier,
      planSegment: params.planSegment,
      studentDiscount: params.studentDiscount,
      creditsLimitDaily: params.planTier === 'free' ? FREE_DAILY_CREDITS : PRO_DAILY_LIMIT_CAP,
      updatedAt: serverTimestamp(),
    };
    if (params.resetCredits) {
      payload.creditsUsedToday = 0;
    }
    await updateDoc(doc(db, 'users', params.uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminResolveSubscriptionRequest(params: {
  request: SubscriptionRequest;
  decision: 'approved' | 'rejected';
}): Promise<void> {
  const path = `subscriptionRequests/${params.request.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'subscriptionRequests', params.request.id), {
      status: params.decision,
      updatedAt: serverTimestamp(),
    });
    if (params.decision === 'approved') {
      batch.update(doc(db, 'users', params.request.userId), {
        planTier: params.request.planTier,
        planSegment: params.request.segment,
        studentDiscount: params.request.studentDiscount,
        creditsLimitDaily: PRO_DAILY_LIMIT_CAP,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
