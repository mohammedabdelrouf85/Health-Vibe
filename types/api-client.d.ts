/**
 * Health Vibe AI - Universal API Client & React Hooks TypeScript Definitions
 * Ambient type declarations for headless client decoupling.
 */

import { CaseStatus, PriorityLevel, VitalSigns } from './clinical-schemas';
import { AppointmentSlot } from './scheduling-telehealth';

export interface ApiError {
  code: string;
  message: string;
  messageAr: string;
  details?: any;
}

export interface ApiResponse<T = any> {
  success: boolean;
  status: number;
  data: T | null;
  error: ApiError | null;
  meta: {
    timestamp: string;
    requestId?: string;
    [key: string]: any;
  };
}

export interface TokenStorage {
  getIdToken(): Promise<string | null>;
  setIdToken(token: string | null): Promise<void>;
  getRefreshToken?(): Promise<string | null>;
  setRefreshToken?(token: string | null): Promise<void>;
  getUser?(): Promise<any | null>;
  setUser?(user: any | null): Promise<void>;
  clear(): Promise<void>;
}

export interface ClientConfig {
  baseUrl?: string;
  timeoutMs?: number;
  maxRetries?: number;
  retryDelayMs?: number;
  storage?: TokenStorage;
  clientPlatform?: string;
  fetch?: (input: any, init?: any) => Promise<any>;
  onUnauthorized?: () => Promise<void> | void;
  appCheckTokenProvider?: () => Promise<string | null>;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  name?: string;
  role: 'patient' | 'doctor' | 'clinic_admin' | 'super_admin' | 'support' | 'nurse';
  clinicId?: string;
  verifiedDoctor?: boolean;
  phone?: string;
}

export interface AssessmentPayload {
  patientId?: string;
  vitals?: VitalSigns;
  symptoms?: Record<string, any>;
  notes?: string;
  clinicId?: string;
  [key: string]: any;
}

export interface CaseRecord {
  id: string;
  patientId: string;
  status: CaseStatus;
  priority?: PriorityLevel;
  doctorId?: string;
  doctorName?: string;
  clinicId?: string;
  submittedAt: number | string;
  vitals?: VitalSigns;
  [key: string]: any;
}

export interface IAuthService {
  getStoredUser(): Promise<UserProfile | null>;
  isAuthenticated(): Promise<boolean>;
  setSession(session: { idToken: string; refreshToken?: string | null; user?: UserProfile | null }): Promise<void>;
  clearSession(): Promise<void>;
  getProfile(): Promise<ApiResponse<UserProfile>>;
  login(credentials: { email: string; password: string }): Promise<ApiResponse<{ token: string; user: UserProfile }>>;
  register(payload: { email: string; password: string; name: string; phone?: string; role?: string }): Promise<ApiResponse<{ token: string; user: UserProfile }>>;
  logout(): Promise<ApiResponse<{ message: string }>>;
  requestPasswordReset(email: string): Promise<ApiResponse<any>>;
  syncRole(): Promise<ApiResponse<any>>;
}

export interface IAssessmentService {
  submitAssessment(payload: AssessmentPayload): Promise<ApiResponse<any>>;
  getLatest(patientId: string): Promise<ApiResponse<any>>;
  getHistory(patientId: string, query?: Record<string, any>): Promise<ApiResponse<any>>;
  compareAssessments(patientId: string, query?: Record<string, any>): Promise<ApiResponse<any>>;
  getMedicalSummary(patientId: string): Promise<ApiResponse<any>>;
}

export interface ICasesService {
  listCases(query?: Record<string, any>): Promise<ApiResponse<CaseRecord[] | { cases: CaseRecord[] }>>;
  getCaseDetails(caseId: string): Promise<ApiResponse<CaseRecord>>;
  updateCaseStatus(caseId: string, payload: { status: CaseStatus; note?: string; escalationReason?: string | null }): Promise<ApiResponse<any>>;
  assignDoctor(payload: { caseId: string; doctorId: string; doctorName: string; clinicId?: string | null }): Promise<ApiResponse<any>>;
  reviewCase(caseId: string, reviewPayload: Record<string, any>): Promise<ApiResponse<any>>;
}

export interface IAppointmentsService {
  getAvailableSlots(query?: Record<string, any>): Promise<ApiResponse<AppointmentSlot[]>>;
  bookAppointment(payload: { doctorId: string; slotTime: string; clinicId: string; reason?: string; consultationType?: string }): Promise<ApiResponse<any>>;
  cancelAppointment(appointmentId: string, reason?: string): Promise<ApiResponse<any>>;
  rescheduleAppointment(appointmentId: string, newSlotTime: string): Promise<ApiResponse<any>>;
}

export interface IReportsService {
  getDoctorIdentity(caseId: string): Promise<ApiResponse<any>>;
  verifyReport(refOrId: string): Promise<ApiResponse<any>>;
}

export interface INotificationsService {
  getPreferences(): Promise<ApiResponse<any>>;
  updatePreferences(preferences: Record<string, any>): Promise<ApiResponse<any>>;
  getHistory(query?: Record<string, any>): Promise<ApiResponse<any>>;
  subscribePush(subscription: any): Promise<ApiResponse<any>>;
}

export interface ITelehealthService {
  getSessionToken(sessionId: string): Promise<ApiResponse<any>>;
  recordConsent(sessionId: string, consentData: any): Promise<ApiResponse<any>>;
}

export interface IKpiService {
  getMetrics(query?: Record<string, any>): Promise<ApiResponse<any>>;
  getUnusualAccessMetrics(): Promise<ApiResponse<any>>;
}

export interface CryptoEngine {
  deriveKey(passphrase: string): any;
  sha256(data: any): string;
  encrypt(plaintext: string, keyPassphrase?: string): string;
  decrypt(ciphertext: string, keyPassphrase?: string): string | null;
}

export interface TenantIsolationGuard {
  checkClinicTenantBoundary(currentUser: any, requestedClinicId: string): { allowed: boolean; error?: string };
  checkPatientSandbox(currentUser: any, targetPatientId: string): { allowed: boolean; error?: string };
  buildSecurityHeaders(options?: { currentUser?: any; payload?: any; clientPlatform?: string }): Record<string, string>;
}

export declare class HealthVibeClient {
  constructor(config?: ClientConfig);
  static create(config?: ClientConfig): HealthVibeClient;
  static MemoryTokenStorage: new () => TokenStorage;
  static LocalStorageTokenStorage: new (prefix?: string) => TokenStorage;
  static EncryptedTokenStorage: new (options?: { secretKey?: string; underlyingStorage?: any; prefix?: string }) => TokenStorage;
  static CryptoEngine: CryptoEngine;
  static TenantIsolationGuard: TenantIsolationGuard;
  static ApiResponse: typeof ApiResponse;

  auth: IAuthService;
  assessments: IAssessmentService;
  cases: ICasesService;
  appointments: IAppointmentsService;
  reports: IReportsService;
  notifications: INotificationsService;
  telehealth: ITelehealthService;
  kpi: IKpiService;

  request(endpoint: string, options?: any): Promise<ApiResponse<any>>;
}

export default HealthVibeClient;

