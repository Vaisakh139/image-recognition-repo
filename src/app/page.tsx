'use client'

import React from "react";
import { useRouter } from "next/navigation";

export default function RecognitionMenu() {
  const router = useRouter();

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-6 bg-gray-100 dark:bg-black p-6">
      <h1 className="text-2xl font-semibold dark:text-white">Choose Recognition Mode</h1>

      <div className="flex flex-col md:flex-row gap-4">
        <button
          className="px-8 py-4 text-lg rounded-xl shadow border border-gray-400 dark:border-gray-600 hover:bg-blue-500 hover:text-white transition"
          onClick={() => router.push("/live-recog")}
        >
          Live Recognition
        </button>

        <button
          className="px-8 py-4 text-lg rounded-xl shadow border border-gray-400 dark:border-gray-600 hover:bg-green-500 hover:text-white transition"
          onClick={() => router.push("/image-recog")}
        >
          Image Recognition
        </button>
      </div>
    </div>
  );
}