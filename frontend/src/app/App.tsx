import React from 'react';
import { MotionConfig } from 'motion/react';
import { RouterProvider } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { router } from './router';

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider>
        <RouterProvider router={router} />
      </TooltipProvider>
    </MotionConfig>
  );
}
