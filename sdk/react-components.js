/**
 * Health Vibe AI - React & Next.js API-Bound UI Components
 * Version: 2.0.0 | Authoritative Engineering Standard
 * 
 * Production-ready UI components connected directly to the decoupled API SDK:
 * 1. ApiStateFeedback: Universal state container (Skeleton, Error Banner, Empty State, Success).
 * 2. TriageAssessmentForm: Respiratory clinical assessment form with physiological bounds and loading/error states.
 * 3. DoctorQueueWorkspace: Live physician triage queue with priority badges, optimistic updates, and error rollback.
 */

(function (root, factory) {
  if (typeof module === 'object' && typeof module.exports === 'object') {
    module.exports = factory();
  } else if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else {
    root.HealthVibeComponents = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function getReact() {
    if (typeof globalThis !== 'undefined' && globalThis.React) return globalThis.React;
    if (typeof window !== 'undefined' && window.React) return window.React;
    try {
      return require('react');
    } catch (e) {
      return null;
    }
  }

  const { useAssessment, useDoctorQueue } = (function () {
    try {
      return require('./react-hooks');
    } catch (e) {
      return (typeof globalThis !== 'undefined' && globalThis.HealthVibeReact) ? globalThis.HealthVibeReact : {};
    }
  })();

  /**
   * 1. Universal ApiStateFeedback Component
   * Renders Loading Skeleton, Error Banner with Retry, Empty State, or Content.
   */
  function ApiStateFeedback({
    loading = false,
    error = null,
    isEmpty = false,
    onRetry = null,
    loadingText = 'جاري الاتصال بالنظام وتحميل البيانات...',
    emptyTitle = 'لا توجد بيانات متاحة حالياً',
    emptyDescription = 'لم يتم تسجيل أي سجلات سريرية مطابقة لهذا البحث.',
    children = null
  }) {
    const React = getReact();
    if (!React) throw new Error('ApiStateFeedback requires React');

    // 1. Loading State (Accessible Skeleton with Spinner)
    if (loading) {
      return React.createElement(
        'div',
        {
          className: 'hv-state-loading p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm text-center space-y-4 animate-pulse',
          role: 'status',
          'aria-busy': 'true',
          'aria-live': 'polite'
        },
        React.createElement(
          'div',
          { className: 'inline-flex items-center justify-center w-12 h-12 rounded-full bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400' },
          React.createElement(
            'svg',
            { className: 'w-6 h-6 animate-spin', viewBox: '0 0 24 24', fill: 'none' },
            React.createElement('circle', { className: 'opacity-25', cx: '12', cy: '12', r: '10', stroke: 'currentColor', strokeWidth: '4' }),
            React.createElement('path', { className: 'opacity-75', fill: 'currentColor', d: 'M4 12a8 8 0 018-8v8z' })
          )
        ),
        React.createElement('p', { className: 'text-sm font-medium text-slate-600 dark:text-slate-300' }, loadingText),
        React.createElement(
          'div',
          { className: 'space-y-2 max-w-md mx-auto pt-2' },
          React.createElement('div', { className: 'h-4 bg-slate-200 dark:bg-slate-700 rounded-md w-3/4 mx-auto' }),
          React.createElement('div', { className: 'h-3 bg-slate-200 dark:bg-slate-700 rounded-md w-1/2 mx-auto' })
        )
      );
    }

    // 2. Error State (Actionable Bilingual Error Banner with Retry)
    if (error) {
      const code = error.code || 'UNKNOWN_ERROR';
      const message = error.messageAr || error.message || 'حدث خطأ أثناء معالجة الطلب';
      const isAuthError = code === 'UNAUTHORIZED' || error.status === 401;
      const isTimeout = code === 'REQUEST_TIMEOUT' || error.status === 408;

      return React.createElement(
        'div',
        {
          className: 'hv-state-error p-5 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/80 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200 space-y-3',
          role: 'alert',
          'aria-live': 'assertive'
        },
        React.createElement(
          'div',
          { className: 'flex items-center justify-between' },
          React.createElement(
            'div',
            { className: 'flex items-center space-x-2 space-x-reverse' },
            React.createElement(
              'span',
              { className: 'w-2.5 h-2.5 rounded-full bg-rose-600 animate-ping' }
            ),
            React.createElement('h4', { className: 'font-semibold text-base' }, isTimeout ? 'تنبيه: مهلة الاستجابة انتهت' : 'تعذر إتمام العملية')
          ),
          React.createElement(
            'span',
            { className: 'text-xs font-mono px-2 py-0.5 rounded bg-rose-200 dark:bg-rose-900 text-rose-800 dark:text-rose-300' },
            code
          )
        ),
        React.createElement('p', { className: 'text-sm leading-relaxed' }, message),
        onRetry
          ? React.createElement(
              'button',
              {
                type: 'button',
                onClick: onRetry,
                className: 'mt-2 inline-flex items-center px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-sm font-medium transition shadow-sm hover:shadow'
              },
              isAuthError ? 'تسجيل الدخول مجدداً' : 'إعادة المحاولة الآن'
            )
          : null
      );
    }

    // 3. Honest Empty State (Zero Fabricated Data)
    if (isEmpty) {
      return React.createElement(
        'div',
        { className: 'hv-state-empty p-8 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-2' },
        React.createElement(
          'div',
          { className: 'w-12 h-12 mx-auto rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400' },
          '📂'
        ),
        React.createElement('h4', { className: 'font-medium text-slate-800 dark:text-slate-200' }, emptyTitle),
        React.createElement('p', { className: 'text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto' }, emptyDescription)
      );
    }

    // 4. Success / Content State
    return children;
  }

  /**
   * 2. TriageAssessmentForm Component
   * Connected to useAssessment with real-time vitals validation, loading spinner, and red-flag guards.
   */
  function TriageAssessmentForm({ onSubmitted = null }) {
    const React = getReact();
    if (!React) throw new Error('TriageAssessmentForm requires React');

    const { submit, submitting, result, error, reset } = useAssessment();
    const [spo2, setSpo2] = React.useState('');
    const [temperature, setTemperature] = React.useState('');
    const [respiratoryRate, setRespiratoryRate] = React.useState('');
    const [coughSeverity, setCoughSeverity] = React.useState('mild');
    const [chestPain, setChestPain] = React.useState(false);
    const [validationError, setValidationError] = React.useState(null);

    // Physiological guardrails
    const isRedFlag = Number(spo2) > 0 && Number(spo2) < 88 || chestPain;

    const handleSubmit = async (e) => {
      e.preventDefault();
      setValidationError(null);

      const numSpo2 = Number(spo2);
      const numTemp = Number(temperature);
      const numResp = Number(respiratoryRate);

      if (!spo2 || isNaN(numSpo2) || numSpo2 < 50 || numSpo2 > 100) {
        setValidationError('نسبة الأكسجين SpO2 يجب أن تكون رقماً بين 50% و 100%');
        return;
      }

      if (temperature && (isNaN(numTemp) || numTemp < 34 || numTemp > 43)) {
        setValidationError('درجة الحرارة يجب أن تكون بين 34°C و 43°C');
        return;
      }

      if (respiratoryRate && (isNaN(numResp) || numResp < 8 || numResp > 60)) {
        setValidationError('معدل التنفس يجب أن يكون بين 8 و 60 نفس/دقيقة');
        return;
      }

      const payload = {
        vitals: {
          spo2: numSpo2,
          temperature: numTemp || undefined,
          respiratoryRate: numResp || undefined
        },
        symptoms: {
          coughSeverity,
          chestPain
        },
        submittedAt: Date.now()
      };

      const res = await submit(payload);
      if (res.success && onSubmitted) {
        onSubmitted(res.data);
      }
    };

    // If assessment succeeded, render confirmation
    if (result) {
      return React.createElement(
        'div',
        { className: 'p-6 bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 rounded-2xl text-center space-y-4' },
        React.createElement('div', { className: 'text-4xl' }, '✅'),
        React.createElement('h3', { className: 'text-lg font-bold text-teal-900 dark:text-teal-100' }, 'تم تسجيل التقييم السريري بنجاح'),
        React.createElement(
          'p',
          { className: 'text-sm text-teal-800 dark:text-teal-200' },
          'رقم الحالة: ',
          React.createElement('strong', null, result.caseId || result.id || 'قيد المعالجة')
        ),
        React.createElement(
          'button',
          {
            type: 'button',
            onClick: () => {
              reset();
              setSpo2('');
              setTemperature('');
              setRespiratoryRate('');
            },
            className: 'px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-sm font-medium'
          },
          'إجراء تقييم جديد'
        )
      );
    }

    return React.createElement(
      'form',
      { onSubmit: handleSubmit, className: 'space-y-4 max-w-lg mx-auto p-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm' },
      React.createElement('h3', { className: 'text-lg font-bold text-slate-900 dark:text-slate-100' }, 'تقييم الأعراض التنفسية الذكي'),

      // Red Flag Warning
      isRedFlag
        ? React.createElement(
            'div',
            { className: 'p-3 bg-red-100 dark:bg-red-950/60 border border-red-300 dark:border-red-800 rounded-lg text-red-900 dark:text-red-200 text-xs font-semibold flex items-center space-x-2 space-x-reverse' },
            React.createElement('span', null, '🚨 تنبيه سريري حرج:'),
            React.createElement('span', null, 'مستوى الأكسجين منخفض أو يوجد ألم بالصدر. يرجى التوجه لأقرب طوارئ أو الاتصال بالإسعاف (123).')
          )
        : null,

      // Validation error
      validationError
        ? React.createElement('div', { className: 'p-2 bg-rose-50 text-rose-700 text-xs rounded border border-rose-200' }, validationError)
        : null,

      // API Error Banner
      error
        ? React.createElement(ApiStateFeedback, { error })
        : null,

      // SpO2 Field
      React.createElement(
        'div',
        { className: 'space-y-1' },
        React.createElement('label', { className: 'block text-xs font-semibold text-slate-700 dark:text-slate-300' }, 'نسبة تشبع الأكسجين (SpO2 %) *'),
        React.createElement('input', {
          type: 'number',
          min: '50',
          max: '100',
          disabled: submitting,
          placeholder: 'مثال: 97',
          value: spo2,
          onChange: e => setSpo2(e.target.value),
          className: 'w-full px-3 py-2 border rounded-lg dark:bg-slate-800 dark:border-slate-700 text-slate-900 dark:text-slate-100 disabled:opacity-50',
          required: true
        })
      ),

      // Temperature Field
      React.createElement(
        'div',
        { className: 'space-y-1' },
        React.createElement('label', { className: 'block text-xs font-semibold text-slate-700 dark:text-slate-300' }, 'درجة الحرارة (°C)'),
        React.createElement('input', {
          type: 'number',
          step: '0.1',
          min: '34',
          max: '43',
          disabled: submitting,
          placeholder: 'مثال: 37.2',
          value: temperature,
          onChange: e => setTemperature(e.target.value),
          className: 'w-full px-3 py-2 border rounded-lg dark:bg-slate-800 dark:border-slate-700 text-slate-900 dark:text-slate-100 disabled:opacity-50'
        })
      ),

      // Respiratory Rate Field
      React.createElement(
        'div',
        { className: 'space-y-1' },
        React.createElement('label', { className: 'block text-xs font-semibold text-slate-700 dark:text-slate-300' }, 'معدل التنفس (نفس/دقيقة)'),
        React.createElement('input', {
          type: 'number',
          min: '8',
          max: '60',
          disabled: submitting,
          placeholder: 'مثال: 16',
          value: respiratoryRate,
          onChange: e => setRespiratoryRate(e.target.value),
          className: 'w-full px-3 py-2 border rounded-lg dark:bg-slate-800 dark:border-slate-700 text-slate-900 dark:text-slate-100 disabled:opacity-50'
        })
      ),

      // Chest Pain Checkbox
      React.createElement(
        'label',
        { className: 'flex items-center space-x-2 space-x-reverse cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300 pt-1' },
        React.createElement('input', {
          type: 'checkbox',
          checked: chestPain,
          disabled: submitting,
          onChange: e => setChestPain(e.target.checked),
          className: 'rounded text-teal-600 focus:ring-teal-500'
        }),
        React.createElement('span', null, 'أشعر بألم حاد أو ضغط مستمر في منطقة الصدر')
      ),

      // Submit Button with Loading Indicator
      React.createElement(
        'button',
        {
          type: 'submit',
          disabled: submitting,
          className: 'w-full py-2.5 px-4 bg-teal-600 hover:bg-teal-700 text-white rounded-lg font-medium text-sm transition flex items-center justify-center space-x-2 space-x-reverse disabled:opacity-50 shadow-sm'
        },
        submitting
          ? [
              React.createElement('div', { key: 'spin', className: 'w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin' }),
              React.createElement('span', { key: 'text' }, 'جاري التقييم السريري...')
            ]
          : React.createElement('span', null, 'إرسال التقييم للطبيب المشرف')
      )
    );
  }

  /**
   * 3. DoctorQueueWorkspace Component
   * Connected to useDoctorQueue with skeleton loading, status filtering, and optimistic state progression.
   */
  function DoctorQueueWorkspace() {
    const React = getReact();
    if (!React) throw new Error('DoctorQueueWorkspace requires React');

    const { cases, loading, error, filter, setFilter, refresh, updateStatus } = useDoctorQueue({ status: 'submitted' });
    const [updatingCaseId, setUpdatingCaseId] = React.useState(null);

    const handleAction = async (caseId, nextStatus) => {
      setUpdatingCaseId(caseId);
      await updateStatus(caseId, { status: nextStatus });
      setUpdatingCaseId(null);
    };

    return React.createElement(
      'div',
      { className: 'space-y-4 max-w-3xl mx-auto p-4' },
      React.createElement(
        'div',
        { className: 'flex items-center justify-between' },
        React.createElement('h2', { className: 'text-xl font-bold text-slate-900 dark:text-slate-100' }, 'طابور الفرز والمراجعة السريرية'),
        React.createElement(
          'button',
          {
            type: 'button',
            onClick: refresh,
            disabled: loading,
            className: 'text-xs px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition'
          },
          '🔄 تحديث القائمة'
        )
      ),

      // State Feedback for Doctor Queue
      React.createElement(
        ApiStateFeedback,
        {
          loading,
          error,
          isEmpty: !loading && !error && (!cases || cases.length === 0),
          onRetry: refresh,
          loadingText: 'جاري استرجاع حالات طابور الفرز السريري...',
          emptyTitle: 'طابور المراجعة فارغ تماماً',
          emptyDescription: 'تم فحص واعتماد كافة الحالات التنفسية المسندة لعيادتكم.'
        },
        React.createElement(
          'div',
          { className: 'space-y-3' },
          cases.map(c =>
            React.createElement(
              'div',
              {
                key: c.id,
                className: 'p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex items-center justify-between'
              },
              React.createElement(
                'div',
                { className: 'space-y-1' },
                React.createElement(
                  'div',
                  { className: 'flex items-center space-x-2 space-x-reverse' },
                  React.createElement('span', { className: 'font-bold text-sm text-slate-800 dark:text-slate-200' }, `حالة: #${c.id.slice(0, 8)}`),
                  React.createElement(
                    'span',
                    {
                      className: `px-2 py-0.5 rounded text-xs font-semibold ${
                        c.priority === 'critical' ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300' : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300'
                      }`
                    },
                    c.priority === 'critical' ? '🚨 حالة حرجة' : 'أولوية معتادة'
                  )
                ),
                React.createElement(
                  'p',
                  { className: 'text-xs text-slate-500 dark:text-slate-400' },
                  `الأكسجين: ${c.vitals?.spo2 || '--'}% | الحرارة: ${c.vitals?.temperature || '--'}°C | معدل التنفس: ${c.vitals?.respiratoryRate || '--'}`
                )
              ),
              React.createElement(
                'button',
                {
                  type: 'button',
                  disabled: updatingCaseId === c.id,
                  onClick: () => handleAction(c.id, 'under_review'),
                  className: 'px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-medium transition disabled:opacity-50'
                },
                updatingCaseId === c.id ? 'جاري الفحص...' : 'بدء الفحص السريري'
              )
            )
          )
        )
      )
    );
  }

  return {
    ApiStateFeedback,
    TriageAssessmentForm,
    DoctorQueueWorkspace
  };
});
