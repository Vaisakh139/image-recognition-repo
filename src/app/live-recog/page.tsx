"use client";

import { useEffect, useRef } from "react";
import * as cocoSsd from "@tensorflow-models/coco-ssd";
import "@tensorflow/tfjs";

export default function LiveRecognition() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const setupCamera = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user" },
      audio: false,
    });

    if (!videoRef.current) return;

    videoRef.current.srcObject = stream;

    return new Promise<void>((resolve) => {
      videoRef.current!.onloadedmetadata = () => {
        videoRef.current!.play();
        resolve();
      };
    });
  };

  const renderPredictions = (predictions: cocoSsd.DetectedObject[]) => {
    if (!canvasRef.current) return;

    const ctx = canvasRef.current.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    const font = "16px sans-serif";
    ctx.font = font;
    ctx.textBaseline = "top";

    predictions.forEach((prediction) => {
      const [x, y, width, height] = prediction.bbox;

      ctx.strokeStyle = "#00FFFF";
      ctx.lineWidth = 4;
      ctx.strokeRect(x, y, width, height);

      ctx.fillStyle = "#451ccdff";
      const textWidth = ctx.measureText(prediction.class).width;
      ctx.fillRect(x, y, textWidth + 7, parseInt(font, 10) + 4);

      ctx.fillStyle = "#e7e6ebff";
      ctx.fillText(prediction.class, x, y);
    });
  };

  const detectFrame = (
    video: HTMLVideoElement,
    model: cocoSsd.ObjectDetection
  ) => {
    model.detect(video).then((predictions) => {
      renderPredictions(predictions);
      requestAnimationFrame(() => detectFrame(video, model));
    });
  };

  const runDetection = async () => {
    try {
      await setupCamera();
      const model = await cocoSsd.load();

      if (videoRef.current && canvasRef.current) {
        canvasRef.current.width = videoRef.current.videoWidth;
        canvasRef.current.height = videoRef.current.videoHeight;

        detectFrame(videoRef.current, model);
      }
    } catch (err) {
      console.error(err);
      alert("Unable to access camera");
    }
  };

  useEffect(() => {
    runDetection();
  }, [runDetection]);

  return (
    <div className="flex min-h-screen justify-center bg-zinc-50 font-sans dark:bg-black">
      <h1 className="text-[30px]">Image Recognition</h1>

      <video
        ref={videoRef}
        autoPlay
        muted
        className="absolute  w-[500px] h-[500px] bg-black"
      />

      <canvas ref={canvasRef} className="absolute w-[500px] h-[500px]" />
    </div>
  );
}
