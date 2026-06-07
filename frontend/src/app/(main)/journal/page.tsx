"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Mic, SquareSquare, Check, X, Tag, Clock } from "lucide-react";

const waveformHeights = [24, 48, 36, 64, 42, 58, 30, 52, 26];

export default function JournalPage() {
  const router = useRouter();
  const [isRecording, setIsRecording] = useState(true);
  const [showReview, setShowReview] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [showRoutineModal, setShowRoutineModal] = useState(false);

  useEffect(() => {
    // Auto-stop recording after 4 seconds for mock purposes
    if (isRecording) {
      const timer = setTimeout(() => {
        setIsRecording(false);
        setShowReview(true);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [isRecording]);

  const handleStopRecording = () => {
    setIsRecording(false);
    setShowReview(true);
  };

  const handleSave = async () => {
    setIsSaving(true);
    await new Promise(r => setTimeout(r, 1000));
    setIsSaving(false);
    setIsSaved(true);
  };

  return (
    <section className="w-full flex-1 flex flex-col relative overflow-x-hidden" aria-label="Voice Journal">
      
      {/* Background ambient gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-purple-100/40 to-transparent pointer-events-none" />

      {/* Top Navigation */}
      <header className="relative z-10 p-6 flex justify-between items-center">
        <button 
          onClick={() => router.push('/home')} 
          className="text-[var(--muted)] font-medium text-sm hover:text-[var(--ink)]"
        >
          Cancel
        </button>
        <span className="font-serif font-bold text-[var(--ink)]">Journal</span>
        <div className="w-10"></div> {/* Spacer for centering */}
      </header>

      {/* Recording State */}
      {!showReview && (
        <div className="flex-1 flex flex-col items-center justify-center relative z-10 px-8">
          <h2 className="text-3xl font-serif font-bold text-[var(--ink)] mb-4 text-center">
            {isRecording ? "Record your 遗嘱" : "Processing..."}
          </h2>
          <p className="text-[var(--muted)] text-center max-w-[250px] leading-relaxed mb-16">
            Speak your final wishes, instructions, and legacy notes. Journal is now separate from the daily life check.
          </p>

          {/* Dynamic Waveform Simulation */}
          <div className="flex items-center gap-1 mb-20 h-16">
            {waveformHeights.map((height, i) => (
              <div 
                key={i} 
                className="w-1.5 bg-purple-500 rounded-full animate-pulse"
                style={{
                  height: isRecording ? `${height}px` : "4px",
                  animationDelay: `${i * 0.1}s`,
                  transition: "height 0.2s ease"
                }}
              />
            ))}
          </div>

          <button 
            onClick={handleStopRecording}
            className="w-20 h-20 rounded-full bg-white shadow-xl flex items-center justify-center text-red-500 hover:scale-105 transition-transform"
          >
            {isRecording ? <SquareSquare fill="currentColor" size={24} /> : <Mic size={28} />}
          </button>
        </div>
      )}

      {/* Review State */}
      {showReview && (
        <div className="flex-1 flex flex-col relative z-10 px-6 pb-6 animate-in fade-in slide-in-from-bottom-8 duration-500">
          <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 shadow-xl border border-purple-100/50 flex-1 flex flex-col">
            <h3 className="text-sm font-bold text-purple-600 uppercase tracking-wider mb-4 flex items-center gap-2">
              <Check size={16} /> 
              Review your 遗嘱 draft
            </h3>
            
            <div className="flex-1 space-y-4 text-lg leading-relaxed text-[var(--ink)] font-medium overflow-y-auto">
              <p>
                I want this record to explain my wishes clearly and help my family understand what matters.
              </p>
              <p>
                Oh, I need to make sure the 
                <span className="inline-flex items-center gap-1 mx-1 text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md cursor-pointer hover:bg-blue-100 transition-colors">
                  <Tag size={14} /> #house-in-seattle
                </span>
                is properly maintained. 
              </p>
              <p>
                And please, 
                <span 
                  onClick={() => setShowRoutineModal(true)}
                  className="inline-flex items-center gap-1 mx-1 text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md cursor-pointer hover:bg-emerald-100 transition-colors border-b-2 border-emerald-200"
                >
                  <Clock size={14} /> remember to call David on his birthday
                </span>
                every year and tell him I&apos;m proud of him.
              </p>
            </div>

            <div className="mt-6 pt-6 border-t border-gray-100 flex gap-3">
              <p className="sr-only">
                Journal entries are standalone will and legacy notes, separate from the daily check-in.
              </p>
              <button 
                onClick={() => { setIsRecording(true); setShowReview(false); }}
                className="flex-1 py-4 rounded-xl font-bold text-[var(--muted)] bg-gray-50 hover:bg-gray-100 transition-colors"
              >
                Retake
              </button>
              <button 
                onClick={handleSave}
                disabled={isSaving || isSaved}
                className="flex-[2] py-4 rounded-xl font-bold text-white bg-gradient-to-r from-purple-500 to-purple-600 hover:shadow-lg transition-all flex justify-center items-center gap-2"
              >
                {isSaving ? "Saving..." : isSaved ? "Saved" : "Save 遗嘱 draft"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Routine Confirmation Modal */}
      {showRoutineModal && (
        <div className="absolute inset-0 bg-black/40 z-50 flex items-end animate-in fade-in duration-200">
          <div className="bg-white w-full rounded-t-3xl p-6 shadow-2xl animate-in slide-in-from-bottom-full duration-300">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-bold text-xl text-[var(--ink)]">Confirm Routine</h3>
              <button onClick={() => setShowRoutineModal(false)} className="p-2 text-gray-400 hover:bg-gray-100 rounded-full">
                <X size={20} />
              </button>
            </div>
            
            <div className="space-y-4 mb-8">
              <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1 block">Frequency</label>
                <div className="font-medium text-[var(--ink)] flex items-center justify-between">
                  <span>Annually (Birthday)</span>
                  <span className="text-purple-600 text-sm font-semibold cursor-pointer">Edit</span>
                </div>
              </div>
              
              <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1 block">Recipient</label>
                <div className="font-medium text-[var(--ink)] flex items-center justify-between">
                  <span>David (Son)</span>
                  <span className="text-purple-600 text-sm font-semibold cursor-pointer">Edit</span>
                </div>
              </div>

              <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1 block">Action</label>
                <div className="font-medium text-[var(--ink)] text-sm">
                  Voice Call: &quot;Tell him I&apos;m proud of him&quot;
                </div>
              </div>
            </div>

            <button 
              onClick={() => setShowRoutineModal(false)}
              className="w-full py-4 rounded-xl font-bold text-white bg-[var(--ink)] shadow-md hover:bg-black transition-colors"
            >
              Confirm Delegation
            </button>
          </div>
        </div>
      )}

    </section>
  );
}
