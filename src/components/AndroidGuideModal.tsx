import React from 'react';
import {GitBranch, Smartphone, X} from 'lucide-react';

interface AndroidGuideModalProps {
  onClose: () => void;
  onTriggerGithubPanel: () => void;
}

export const AndroidGuideModal: React.FC<AndroidGuideModalProps> = ({
  onClose,
  onTriggerGithubPanel,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-[#0E1522] p-6 text-slate-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-5 h-5 text-emerald-400" />
            <h2 className="font-display text-xl font-bold text-white">
              Android APK &amp; GitHub Build
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close Android guide"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-sm text-slate-300 leading-relaxed" dir="rtl">
          <p>
            هذا المشروع جاهز بالكامل كـ <strong>تطبيق Android (Capacitor)</strong> مع أذونات الكاميرا
            والاهتزاز والوضع الأفقي وملف <code>android/</code> بالإضافة إلى{' '}
            <strong>GitHub Actions</strong> لبناء ملف الـ <strong>APK</strong> تلقائياً في السحابة.
          </p>
          <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-3.5 text-xs space-y-1.5">
            <div>1. اضغط على زر المزامنة مع GitHub لإرسال الملفات إلى مستودعك <code>ossamasal2012/Light_Wars</code>.</div>
            <div>2. من تبويب <strong>Actions</strong> في GitHub سيتم بناء <code>LightWarsAR-debug.apk</code> تلقائياً وتحميله مباشرة لهاتفك.</div>
            <div>3. أو محلياً: <code>npm run build &amp;&amp; npx cap sync android &amp;&amp; cd android &amp;&amp; ./gradlew assembleDebug</code></div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2.5 justify-end">
          <button
            type="button"
            onClick={() => {
              onClose();
              onTriggerGithubPanel();
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
          >
            <GitBranch className="w-4 h-4" />
            Sync to GitHub Repo
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-cyan-500"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
