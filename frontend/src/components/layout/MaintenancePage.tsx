import React, { useEffect } from 'react';

export const MaintenancePage: React.FC = () => {
  useEffect(() => {
    document.title = '404: This page could not be found';
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-white dark:bg-black text-slate-900 dark:text-slate-100 px-4 select-none">
      <div className="flex items-center">
        <h1 className="text-2xl font-medium pr-5 mr-5 border-r border-slate-300 dark:border-slate-700 leading-[49px]">
          404
        </h1>
        <p className="text-sm font-normal leading-[49px]">
          This page could not be found.
        </p>
      </div>
    </div>
  );
};
