import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  ShieldCheck,
  CheckCircle2,
  Upload,
  Camera,
  UserCheck,
  Lock,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Check
} from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { KYCData, KYCStatus } from '../types';
import { Language, translations } from '../utils/translations';
import { apiFetch } from '../utils/apiClient';
import { compressImageFile } from '../utils/image';

interface KYCVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentKYCStatus: KYCStatus;
  currentKYCData?: KYCData;
  onCompleteKYC: (data: KYCData) => void;
  isDark?: boolean;
  lang?: Language;
  isSignedIn?: boolean;
  onOpenAuthModal?: () => void;
}

export const KYCVerificationModal: React.FC<KYCVerificationModalProps> = ({
  isOpen,
  onClose,
  currentKYCData,
  onCompleteKYC,
  isDark = true,
  lang = 'en',
  isSignedIn = false,
  onOpenAuthModal,
}) => {
  useEscapeKey(isOpen, onClose);
  const t = translations[lang];

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [fullName, setFullName] = useState(currentKYCData?.fullName || '');
  const [dob, setDob] = useState('');
  const [country, setCountry] = useState(currentKYCData?.country || 'Ethiopia');
  const [residentialAddress, setResidentialAddress] = useState(currentKYCData?.residentialAddress || '');
  const [idType, setIdType] = useState<'passport' | 'national_id' | 'fayda_id' | 'kebele_id' | 'drivers_license'>('fayda_id');
  const [idNumber, setIdNumber] = useState(currentKYCData?.idNumber || '');
  const [taxIdOrTin, setTaxIdOrTin] = useState(currentKYCData?.taxIdOrTin || '');
  
  // Document upload state
  const [documentFrontPreview, setDocumentFrontPreview] = useState<string | null>(null);
  const [selfiePreview, setSelfiePreview] = useState<string | null>(null);

  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationSuccess, setVerificationSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const goToStep = (next: 2 | 3) => {
    const missing =
      !fullName.trim() ? (lang === 'am' ? 'እባክዎ ሙሉ ስም ያስገቡ።' : 'Enter a full name.')
      : next === 3 && !idNumber.trim() ? (lang === 'am' ? 'እባክዎ የመታወቂያ ቁጥር ያስገቡ።' : 'Enter an ID number.')
      : null;
    setSubmitError(missing);
    if (!missing) setStep(next);
  };
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isOpen) {
      setVerificationSuccess(false);
      setSubmitError(null);
      setStep(1);
    }
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, target: 'doc' | 'selfie') => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubmitError(null);
    try {
      const compressed = await compressImageFile(file);
      if (target === 'doc') setDocumentFrontPreview(compressed);
      else setSelfiePreview(compressed);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to process selected image file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsVerifying(true);
    setSubmitError(null);

    try {
      const res = await apiFetch<{ success: true; kycData: KYCData; complianceDigest: string }>(
        '/api/kyc/submit',
        {
          method: 'POST',
          body: JSON.stringify({
            fullName,
            idType,
            idNumber,
            country,
            residentialAddress,
            taxIdOrTin,
            dateOfBirth: dob,
            hasDocumentUpload: Boolean(documentFrontPreview),
            hasSelfieUpload: Boolean(selfiePreview),
          }),
        }
      );

      onCompleteKYC({
        ...res.kycData,
        complianceDigest: res.complianceDigest,
      });
      setVerificationSuccess(true);
      closeTimerRef.current = setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save KYC details.');
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={lang === 'am' ? 'የማንነት ዝርዝሮች' : 'Identity details'} className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-3 transition-all ${
      isDark ? 'bg-slate-950/80 backdrop-blur-md' : 'bg-slate-900/35 backdrop-blur-sm'
    }`}>
      <div className={`w-full max-w-[96vw] sm:max-w-md md:max-w-lg max-h-[86vh] sm:max-h-[84vh] rounded-t-2xl sm:rounded-2xl border flex flex-col overflow-hidden transition-all mx-auto ${
        isDark ? 'bg-slate-900 border-slate-800 text-white shadow-2xl shadow-indigo-950/60' : 'bg-white border-slate-300 text-slate-900 shadow-2xl'
      }`}>
        
        {/* Mobile Pull Bar */}
        <div className="w-9 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto my-2 sm:hidden shrink-0" />

        {/* Modal Header */}
        <div className={`px-4 py-3 border-b flex items-center justify-between shrink-0 ${
          isDark ? 'border-slate-800 bg-slate-950/40' : 'border-slate-200 bg-slate-50'
        }`}>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center text-slate-950 shadow-sm shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold font-display flex items-center gap-1.5 flex-wrap">
                <span>{lang === 'am' ? 'የማንነት ማረጋገጫ (KYC)' : 'Seller & Member KYC'}</span>
                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${
                  isDark
                    ? 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                    : 'bg-amber-50 text-amber-800 border-amber-300'
                }`}>
                  {lang === 'am' ? 'ሙከራ ብቻ' : 'Demo only'}
                </span>
              </h2>
              <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {lang === 'am' 
                  ? 'የሚታየው ሂደት ለሙከራ ብቻ ነው፤ ማንነት አይረጋገጥም።' 
                  : 'Demo flow only: identity and AML screening are not connected.'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
              isDark
                ? 'border-slate-700 bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                : 'border-slate-300 bg-slate-100 text-slate-700 hover:text-slate-950 hover:bg-slate-200'
            }`}
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Progression Bar */}
        <div className={`px-4 py-2 border-b flex items-center justify-between text-[11px] font-semibold ${
          isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-100'
        }`}>
          {[
            { num: 1, label: lang === 'am' ? '1. ህጋዊ መረጃ' : '1. Legal Info' },
            { num: 2, label: lang === 'am' ? '2. መታወቂያና ፎቶ' : '2. ID & Biometrics' },
            { num: 3, label: lang === 'am' ? '3. ማስገባት' : '3. Submit' },
          ].map((s) => (
            <div 
              key={s.num} 
              className={`flex items-center gap-1.5 ${
                step === s.num
                  ? 'text-indigo-600 dark:text-indigo-400 font-bold'
                  : step > s.num
                    ? 'text-indigo-600 dark:text-indigo-400'
                    : isDark ? 'text-slate-400' : 'text-slate-600'
              }`}
            >
              <div className={`w-4 h-4 rounded-full text-[9px] flex items-center justify-center font-mono ${
                step === s.num ? 'bg-indigo-500 text-slate-950 font-black' : step > s.num ? 'bg-indigo-600 text-white' : isDark ? 'bg-slate-800 text-slate-400' : 'bg-white border border-slate-300 text-slate-700'
              }`}>
                {step > s.num ? <Check className="w-2.5 h-2.5" /> : s.num}
              </div>
              <span className="hidden sm:inline">{s.label}</span>
            </div>
          ))}
        </div>

        {/* Form Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3 text-xs">
          
          {verificationSuccess ? (
            <div className="py-12 text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-indigo-500/20 border border-indigo-500/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto animate-bounce">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold font-display text-indigo-700 dark:text-indigo-400">
                {lang === 'am' ? 'የሙከራ መረጃ ተቀምጧል' : 'Demo details saved'}
              </h3>
              <p className={`text-xs max-w-md mx-auto ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {lang === 'am'
                  ? 'ማንነት አልተረጋገጠም። እውነተኛ ክፍያ፣ ኤስክሮው ወይም ገቢ ማውጣት አይቻልም።'
                  : 'Identity was not verified. Payments, escrow, and real payouts are not available in this demo.'}
              </p>
            </div>
          ) : (
            <>
              {/* STEP 1: Personal & Legal Details */}
              {step === 1 && (
                <div className="space-y-4">
                  <div className={`p-3 rounded-xl border flex items-center gap-2 ${
                    isDark ? 'bg-indigo-950/30 border-indigo-500/30 text-indigo-300' : 'bg-indigo-50 border-indigo-200 text-indigo-800'
                  }`}>
                    <Lock className="w-4 h-4 shrink-0 text-indigo-400" />
                    <span className="text-[11px]">
                      {lang === 'am'
                        ? 'እውነተኛ የግል መረጃ ወይም መታወቂያ አያስገቡ። ይህ ሙከራ መረጃን አያረጋግጥም።'
                        : 'Do not enter real personal information or upload a real ID. This demo cannot verify identity.'}
                    </span>
                  </div>

                  <div>
                    <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                      {lang === 'am' ? 'ሙሉ ህጋዊ ስም (እንደ መታወቂያዎ)' : 'Full Legal Name (as shown on Government ID)'}
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className={`w-full min-h-[44px] border rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 ${
                        isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        {lang === 'am' ? 'የትውልድ ቀን' : 'Date of Birth'}
                      </label>
                      <input
                        type="date"
                        value={dob}
                        onChange={(e) => setDob(e.target.value)}
                        className={`w-full min-h-[44px] border rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:border-indigo-500 ${
                          isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>
                    <div>
                      <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        {lang === 'am' ? 'የሚኖሩበት ሀገር' : 'Country of Residence'}
                      </label>
                      <select
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        className={`w-full min-h-[44px] border rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 ${
                          isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                        }`}
                      >
                        <option value="United States">United States</option>
                        <option value="Ethiopia">Ethiopia</option>
                        <option value="United Kingdom">United Kingdom</option>
                        <option value="Canada">Canada</option>
                        <option value="Germany">Germany</option>
                        <option value="Kenya">Kenya</option>
                        <option value="Nigeria">Nigeria</option>
                        <option value="UAE">United Arab Emirates</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                      {lang === 'am' ? 'የመኖሪያ አድራሻ (ከተማ እና ሰፈር)' : 'Residential Street Address'}
                    </label>
                    <input
                      type="text"
                      value={residentialAddress}
                      onChange={(e) => setResidentialAddress(e.target.value)}
                      className={`w-full min-h-[44px] border rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 ${
                        isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>

                  {submitError && (
                    <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                      {submitError}
                    </p>
                  )}

                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => goToStep(2)}
                      className="w-full sm:w-auto px-6 py-2.5 min-h-[44px] bg-indigo-600 hover:bg-indigo-500 text-slate-950 font-black rounded-xl shadow-lg transition-all flex items-center justify-center gap-2"
                    >
                      <span>{lang === 'am' ? 'ቀጣይ ደረጃ' : 'Next Step'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 2: Document & Biometric Selfie Upload */}
              {step === 2 && (
                <div className="space-y-4">
                  <div>
                    <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                      {lang === 'am' ? 'የመታወቂያ ዓይነት (Fayda / Kebele / Passport)' : 'Government Identification Type'}
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { id: 'fayda_id', label: lang === 'am' ? '🪪 ፋይዳ ዲጂታል (FIN)' : '🪪 Fayda ID (FIN)' },
                        { id: 'kebele_id', label: lang === 'am' ? '📜 የቀበሌ መታወቂያ' : '📜 Kebele ID' },
                        { id: 'passport', label: lang === 'am' ? '🌐 ፓስፖርት' : '🌐 Passport' },
                        { id: 'drivers_license', label: lang === 'am' ? '🚗 መንጃ ፈቃድ' : '🚗 Driver License' },
                      ].map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setIdType(item.id as any)}
                          className={`min-h-[44px] p-2 rounded-xl border text-center font-bold text-[11px] transition-all cursor-pointer ${
                            idType === item.id 
                              ? 'bg-indigo-600 text-slate-950 border-indigo-600 shadow-sm' 
                              : isDark ? 'bg-slate-950 border-slate-800 text-slate-400' : 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        {idType === 'fayda_id' 
                          ? (lang === 'am' ? 'የፋይዳ ዲጂታል መለያ ቁጥር (FIN)' : 'Fayda ID Number (FIN)')
                          : (lang === 'am' ? 'የመታወቂያ ቁጥር' : 'ID Document Number')}
                      </label>
                      <input
                        type="text"
                        required
                        value={idNumber}
                        onChange={(e) => setIdNumber(e.target.value)}
                        placeholder={idType === 'fayda_id' ? 'ET-FIN-XXXX-XXXX' : 'Document Number'}
                        className={`w-full min-h-[44px] border rounded-xl px-3 py-2 font-mono text-xs focus:outline-none focus:border-indigo-500 ${
                          isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>
                    <div>
                      <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        {lang === 'am' ? 'የግብር ከፋይ መለያ ቁጥር (MoR TIN)' : 'Ministry of Revenues TIN (Optional)'}
                      </label>
                      <input
                        type="text"
                        value={taxIdOrTin}
                        onChange={(e) => setTaxIdOrTin(e.target.value)}
                        placeholder="10-digit TIN (e.g. 0078492019)"
                        className={`w-full min-h-[44px] border rounded-xl px-3 py-2 font-mono text-xs focus:outline-none focus:border-indigo-500 ${
                          isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Document & Selfie Upload Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {/* ID Document Photo */}
                    <div>
                      <span className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        {lang === 'am' ? 'የመታወቂያው የፊት ገጽ ፎቶ' : 'ID Front Photo'}
                      </span>
                      <label className={`aspect-video rounded-xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer overflow-hidden relative ${
                        isDark ? 'bg-slate-950 border-slate-800 hover:border-indigo-500' : 'bg-slate-50 border-slate-300 hover:border-indigo-500'
                      }`}>
                        {documentFrontPreview ? (
                          <img src={documentFrontPreview} alt="ID Front" className="w-full h-full object-cover" />
                        ) : (
                          <div className="text-center p-3">
                            <Upload className="w-5 h-5 mx-auto text-indigo-600 dark:text-indigo-400 mb-1" />
                            <span className={`text-[10px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Upload ID Document</span>
                          </div>
                        )}
                        <input 
                          type="file" 
                          accept="image/png,image/jpeg,image/webp,image/gif" 
                          className="hidden" 
                          onChange={(e) => handleFileUpload(e, 'doc')} 
                        />
                      </label>
                    </div>

                    {/* Live Biometric Selfie */}
                    <div>
                      <span className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        {lang === 'am' ? 'የቀጥታ የፊት ፎቶ (Live Selfie)' : 'Biometric Face Selfie'}
                      </span>
                      <label className={`aspect-video rounded-xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer overflow-hidden relative ${
                        isDark ? 'bg-slate-950 border-slate-800 hover:border-indigo-500' : 'bg-slate-50 border-slate-300 hover:border-indigo-500'
                      }`}>
                        {selfiePreview ? (
                          <img src={selfiePreview} alt="Selfie" className="w-full h-full object-cover" />
                        ) : (
                          <div className="text-center p-3">
                            <Camera className="w-5 h-5 mx-auto text-indigo-600 dark:text-indigo-400 mb-1" />
                            <span className={`text-[10px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Take/Upload Face Photo</span>
                          </div>
                        )}
                        <input 
                          type="file" 
                          accept="image/png,image/jpeg,image/webp,image/gif" 
                          className="hidden" 
                          onChange={(e) => handleFileUpload(e, 'selfie')} 
                        />
                      </label>
                    </div>
                  </div>

                  {submitError && (
                    <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
                      {submitError}
                    </p>
                  )}

                  <div className="pt-2 flex justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className={`px-4 py-2.5 min-h-[44px] rounded-xl font-bold border transition-colors ${
                        isDark ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-300 text-slate-700'
                      }`}
                    >
                      <ArrowLeft className="w-4 h-4 inline mr-1" /> {lang === 'am' ? 'ተመለስ' : 'Back'}
                    </button>
                    <button
                      type="button"
                      onClick={() => goToStep(3)}
                      className="px-6 py-2.5 min-h-[44px] bg-indigo-600 hover:bg-indigo-500 text-slate-950 font-black rounded-xl shadow-lg transition-all flex items-center gap-2"
                    >
                      <span>{lang === 'am' ? 'ቀጣይ ደረጃ' : 'Review & Confirm'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: AML Compliance & Instant Verification Agreement */}
              {step === 3 && (
                <form onSubmit={handleFinalSubmit} className="space-y-4">
                  <div className={`p-4 rounded-2xl border space-y-2.5 ${
                    isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-slate-50 border-slate-300'
                  }`}>
                    <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-400 font-bold text-xs">
                      <Sparkles className="w-4 h-4" />
                      <span>{lang === 'am' ? 'የማንነት ማረጋገጫ ማጠቃለያ' : 'Verification Summary'}</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div>
                        <span className={`block ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{lang === 'am' ? 'ሙሉ ስም:' : 'Legal Name:'}</span>
                        <span className="font-bold">{fullName}</span>
                      </div>
                      <div>
                        <span className={`block ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{lang === 'am' ? 'ሀገር:' : 'Country:'}</span>
                        <span className="font-bold">{country}</span>
                      </div>
                      <div>
                        <span className={`block ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{lang === 'am' ? 'የመታወቂያ ቁጥር / Fayda:' : 'ID Number / Fayda:'}</span>
                        <span className="font-mono font-bold uppercase">{idType} ({idNumber})</span>
                      </div>
                      <div>
                        <span className={`block ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{lang === 'am' ? 'የግብር ቁጥር (TIN):' : 'TIN Number:'}</span>
                        <span className="font-mono font-bold text-indigo-700 dark:text-indigo-400">{taxIdOrTin || 'Not provided'}</span>
                      </div>
                    </div>

                    {/* Demo identity submission notice */}
                    <div className={`p-2.5 rounded-xl border text-[11px] mt-2 ${
                      taxIdOrTin && idNumber 
                        ? isDark ? 'bg-indigo-950/40 border-indigo-500/40 text-indigo-300' : 'bg-indigo-50 border-indigo-300 text-indigo-900'
                        : isDark ? 'bg-amber-950/40 border-amber-500/40 text-amber-300' : 'bg-amber-50 border-amber-300 text-amber-900'
                    }`}>
                      <div className="font-bold flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4" />
                        <span>{lang === 'am' ? 'የሙከራ መረጃ ብቻ፤ ማንነት አልተረጋገጠም' : 'Demo details only; identity is not verified'}</span>
                      </div>
                      <p className="text-[10px] mt-0.5">
                        {lang === 'am'
                          ? 'መረጃዎ በዚህ ሙከራ አይረጋገጥም፤ የግብር ተቀናሽ ወይም ቅጣት አይተገበርም።'
                          : 'Your information is not verified here; no tax withholding or penalty is applied.'}
                      </p>
                    </div>
                  </div>

                  <div className={`p-3 rounded-xl border flex items-start gap-2 text-[11px] ${
                    isDark ? 'bg-slate-900 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-300 text-slate-700'
                  }`}>
                    <ShieldCheck className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                    <span>
                      {lang === 'am'
                        ? 'በዚህ የማረጋገጫ ሂደት የገንዘብ ማጭበርበር መከላከያ (AML) እና ዓለም አቀፍ የነጋዴ ህግጋትን አከብራለሁ።'
                        : 'By submitting, you certify all details are accurate under global anti-money laundering (AML) and merchant compliance standards.'}
                    </span>
                  </div>

                  {!isSignedIn && (
                    <div className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                      isDark ? 'bg-amber-950/30 border-amber-500/30 text-amber-200' : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}>
                      <span>{t.signInRequiredAction}</span>
                      {onOpenAuthModal && (
                        <button
                          type="button"
                          onClick={onOpenAuthModal}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[11px] shrink-0 cursor-pointer"
                        >
                          {t.signInWithGoogle}
                        </button>
                      )}
                    </div>
                  )}

                  {submitError && (
                    <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
                      {submitError}
                    </p>
                  )}

                  <div className="pt-2 flex justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className={`px-4 py-2.5 min-h-[44px] rounded-xl font-bold border transition-colors ${
                        isDark ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-300 text-slate-700'
                      }`}
                    >
                      <ArrowLeft className="w-4 h-4 inline mr-1" /> {lang === 'am' ? 'ተመለስ' : 'Back'}
                    </button>
                    <button
                      type="submit"
                      disabled={isVerifying}
                      className="px-6 py-2.5 min-h-[44px] bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-400 hover:to-purple-400 text-slate-950 font-black rounded-xl shadow-lg transition-all flex items-center gap-2"
                    >
                      {isVerifying ? (
                        <span>{lang === 'am' ? 'የሙከራ ዝርዝሮችን በማስቀመጥ ላይ...' : 'Saving demo details...'}</span>
                      ) : (
                        <>
                          <UserCheck className="w-4 h-4" />
                          <span>{lang === 'am' ? 'የሙከራ ዝርዝሮችን አስቀምጥ' : 'Save demo details'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}

        </div>

      </div>
    </div>
  );
};


