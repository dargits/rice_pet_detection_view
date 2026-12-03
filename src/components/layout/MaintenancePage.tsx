import React from 'react';
import { Sprout, EyeOff, Clock } from 'lucide-react';
import { SITE_HIDDEN_MESSAGE } from '../../config/siteConfig';

export const MaintenancePage: React.FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 px-4 py-12">
      <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl shadow-slate-200/50 dark:shadow-none p-8 text-center space-y-6">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/25 relative">
          <Sprout className="w-8 h-8" />
          <span className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-amber-500 border-2 border-white dark:border-slate-900 flex items-center justify-center shadow">
            <EyeOff className="w-3.5 h-3.5 text-white" />
          </span>
        </div>

        <div className="space-y-2.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/25">
            <Clock className="w-3.5 h-3.5" />
            {SITE_HIDDEN_MESSAGE.badge}
          </span>

          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-slate-100">
            {SITE_HIDDEN_MESSAGE.title}
          </h1>

          <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            {SITE_HIDDEN_MESSAGE.description}
          </p>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-400 dark:text-slate-500">
          RicePest AI • Hệ thống nhận diện sâu bệnh hại lúa
        </div>
      </div>
    </div>
  );
};
