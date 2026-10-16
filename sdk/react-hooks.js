/**
 * Health Vibe AI - React & Next.js Headless Integration Layer
 * Version: 2.0.0 | Authoritative Engineering Standard
 * 
 * Provides idiomatic React & Next.js hooks and context provider:
 * - Compatible with React 18 / 19, Next.js 13/14/15 App Router ('use client') & Pages Router.
 * - Manages authentication lifecycle, optimistic states, loading indicators, and error normalization.
 * - Zero coupled UI markup: provides headless state and actions for custom design systems.
 */

(function (root, factory) {
  if (typeof module === 'object' && typeof module.exports === 'object') {
    module.exports = factory();
  } else if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else {
    root.HealthVibeReact = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // React is required when using these hooks in a React/Next.js application
  function getReact() {
    if (typeof globalThis !== 'undefined' && globalThis.React) return globalThis.React;
    if (typeof window !== 'undefined' && window.React) return window.React;
    try {
      return require('react');
    } catch (e) {
      return null;
    }
  }

  let HealthVibeContext = null;

  function getOrCreateContext(React) {
    if (!HealthVibeContext && React && React.createContext) {
      HealthVibeContext = React.createContext(null);
    }
    return HealthVibeContext;
  }

  /**
   * HealthVibeProvider Context Component
   */
  function HealthVibeProvider({ client, children }) {
    const React = getReact();
    if (!React) {
      throw new Error('HealthVibeProvider: React must be available in environment.');
    }
    const Context = getOrCreateContext(React);
    const [user, setUser] = React.useState(null);
    const [isLoading, setIsLoading] = React.useState(true);

    // Initial session bootstrap
    React.useEffect(() => {
      let isMounted = true;
      async function syncSession() {
        try {
          const storedUser = await client.auth.getStoredUser();
          if (isMounted && storedUser) {
            setUser(storedUser);
          }
          if (await client.auth.isAuthenticated()) {
            const profileRes = await client.auth.getProfile();
            if (isMounted && profileRes.success && profileRes.data) {
              setUser(profileRes.data);
            }
          }
        } catch (err) {
          // Silent fallback on bootstrap
        } finally {
          if (isMounted) setIsLoading(false);
        }
      }
      syncSession();
      return () => {
        isMounted = false;
      };
    }, [client]);

    const value = React.useMemo(() => ({
      client,
      user,
      setUser,
      isLoading,
      setIsLoading,
      isAuthenticated: Boolean(user)
    }), [client, user, isLoading]);

    return React.createElement(Context.Provider, { value }, children);
  }

  /**
   * Hook to access the raw HealthVibeClient instance
   */
  function useHealthVibeClient() {
    const React = getReact();
    if (!React) throw new Error('useHealthVibeClient requires React');
    const Context = getOrCreateContext(React);
    const ctx = React.useContext(Context);
    if (!ctx) {
      throw new Error('useHealthVibeClient must be used within a <HealthVibeProvider>');
    }
    return ctx.client;
  }

  /**
   * Authentication Hook: Sign-in, sign-up, sign-out, session state
   */
  function useAuth() {
    const React = getReact();
    if (!React) throw new Error('useAuth requires React');
    const Context = getOrCreateContext(React);
    const ctx = React.useContext(Context);
    if (!ctx) {
      throw new Error('useAuth must be used within a <HealthVibeProvider>');
    }

    const { client, user, setUser, isLoading, setIsLoading } = ctx;
    const [authError, setAuthError] = React.useState(null);

    const login = React.useCallback(async ({ email, password }) => {
      setIsLoading(true);
      setAuthError(null);
      const res = await client.auth.login({ email, password });
      setIsLoading(false);
      if (res.success && res.data?.user) {
        setUser(res.data.user);
        return res;
      }
      setAuthError(res.error);
      return res;
    }, [client, setUser, setIsLoading]);

    const register = React.useCallback(async (payload) => {
      setIsLoading(true);
      setAuthError(null);
      const res = await client.auth.register(payload);
      setIsLoading(false);
      if (res.success && res.data?.user) {
        setUser(res.data.user);
        return res;
      }
      setAuthError(res.error);
      return res;
    }, [client, setUser, setIsLoading]);

    const logout = React.useCallback(async () => {
      setIsLoading(true);
      await client.auth.logout();
      setUser(null);
      setIsLoading(false);
    }, [client, setUser, setIsLoading]);

    return {
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      authError,
      login,
      register,
      logout,
      role: user?.role || 'anonymous'
    };
  }

  /**
   * Clinical Assessment Hook: Pre-triage submission and status tracking
   */
  function useAssessment() {
    const client = useHealthVibeClient();
    const React = getReact();
    const [submitting, setSubmitting] = React.useState(false);
    const [result, setResult] = React.useState(null);
    const [error, setError] = React.useState(null);

    const submit = React.useCallback(async (assessmentData) => {
      setSubmitting(true);
      setError(null);
      const res = await client.assessments.submitAssessment(assessmentData);
      setSubmitting(false);
      if (res.success) {
        setResult(res.data);
        return res;
      }
      setError(res.error);
      return res;
    }, [client]);

    return {
      submit,
      submitting,
      result,
      error,
      reset: () => {
        setResult(null);
        setError(null);
      }
    };
  }

  /**
   * Doctor Clinical Queue Hook: Fetching, filtering, and status progression
   */
  function useDoctorQueue(initialFilter = {}) {
    const client = useHealthVibeClient();
    const React = getReact();
    const [cases, setCases] = React.useState([]);
    const [filter, setFilter] = React.useState(initialFilter);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState(null);

    const loadQueue = React.useCallback(async () => {
      setLoading(true);
      setError(null);
      const res = await client.cases.listCases(filter);
      setLoading(false);
      if (res.success) {
        setCases(Array.isArray(res.data) ? res.data : (res.data?.cases || []));
      } else {
        setError(res.error);
      }
    }, [client, filter]);

    React.useEffect(() => {
      loadQueue();
    }, [loadQueue]);

    const updateStatus = React.useCallback(async (caseId, statusPayload) => {
      const res = await client.cases.updateCaseStatus(caseId, statusPayload);
      if (res.success) {
        // Optimistic UI state update
        setCases(prev => prev.map(c => (c.id === caseId ? { ...c, status: statusPayload.status } : c)));
      }
      return res;
    }, [client]);

    return {
      cases,
      loading,
      error,
      filter,
      setFilter,
      refresh: loadQueue,
      updateStatus
    };
  }

  /**
   * Appointments Hook: Available slots querying and reservation
   */
  function useAppointments() {
    const client = useHealthVibeClient();
    const React = getReact();
    const [booking, setBooking] = React.useState(false);
    const [error, setError] = React.useState(null);

    const book = React.useCallback(async (bookingData) => {
      setBooking(true);
      setError(null);
      const res = await client.appointments.bookAppointment(bookingData);
      setBooking(false);
      if (!res.success) {
        setError(res.error);
      }
      return res;
    }, [client]);

    const getAvailableSlots = React.useCallback(async (query) => {
      return await client.appointments.getAvailableSlots(query);
    }, [client]);

    return {
      booking,
      error,
      book,
      getAvailableSlots
    };
  }

  return {
    HealthVibeProvider,
    useHealthVibeClient,
    useAuth,
    useAssessment,
    useDoctorQueue,
    useAppointments
  };
});
