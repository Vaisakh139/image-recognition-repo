"use client";

// import * as mobilenet from "@tensorflow-models/mobilenet";
import * as cocoSsd from "@tensorflow-models/coco-ssd";

import "@tensorflow/tfjs";
import Image from "next/image";
import { useState, useRef } from "react";

// interface Prediction {
//   className: string;
//   probability: number;
// }

function ImageRecognition() {
  const [imageUrl, setImageUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [predictions, setPredictions] = useState<cocoSsd.DetectedObject[]>([]); // <-- type added
  const imgRef = useRef<HTMLImageElement | null>(null);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e?.target?.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setImageUrl(url);
      setPredictions([]); // reset predictions on new image
    }
  };

  const handleClassify = async () => {
    if (!imgRef.current) return;
    try {
      setLoading(true);
      // const model = await mobilenet.load();
      // const prediction = await model.classify(imgRef.current);
      const model = await cocoSsd.load();
      const prediction = await model.detect(imgRef.current);
      setPredictions(prediction);
      setPredictions(prediction);
    } catch (err) {
      console.error("Classification error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = () => {
    setImageUrl("");
    setPredictions([]);
  };

  return (
    <div className="flex flex-col md:flex-row gap-10 p-6 bg-dark">
      {/* Upload / Buttons Section */}
      <div
        className={`mt-10 p-6 rounded-2xl shadow-xl text-center transition-all `}
      >
        <h1 className="text-2xl font-semibold text-[#7397CC] mb-6">
          Upload an Image
        </h1>

        <label
          htmlFor="file-upload"
          className="bg-[#0d0101] cursor-pointer flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-xl p-6 hover:border-blue-500 hover:bg-[#000814] transition"
        >
          <span className="text-gray-600 font-medium">
            Click to select an image
          </span>
          <span className="text-gray-400 text-sm">PNG, JPG, JPEG</span>

          <input
            id="file-upload"
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleImageChange}
          />
        </label>

        <div className="flex gap-4 justify-center mt-6">
          <button
            onClick={handleDelete}
            disabled={!imageUrl || loading}
            className="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:bg-gray-500"
          >
            Delete
          </button>

          <button
            onClick={handleClassify}
            disabled={!imageUrl || loading}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:bg-gray-500"
          >
            {loading ? "Classifying..." : "Classify"}
          </button>
        </div>
      </div>

      {/* Image Preview Section */}
      {imageUrl && (
        <div
          className={`mt-10 p-4 rounded-2xl transition-all ${
            predictions.length
              ? "border-4 border-green-500"
              : "border-2 border-gray-500"
          }`}
        >
          <Image
            ref={imgRef}
            src={imageUrl}
            alt="Uploaded preview"
            width={300}
            height={225}
            className="rounded-xl shadow-lg"
          />

          {/* Display Predictions */}
          {predictions.length > 0 && (
            <div className="mt-4 text-left">
              <h2 className="text-lg font-semibold text-white mb-2">
                Predictions:
              </h2>
              <ul className="list-disc pl-5 text-white">
                {predictions.map((pred: cocoSsd.DetectedObject, index: number) => (
                  <li key={index}>{pred.class}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default ImageRecognition;
