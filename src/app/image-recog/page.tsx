"use client";

import React, { useRef, useState, useEffect } from "react";
import * as mobilenet from "@tensorflow-models/mobilenet";
import "@tensorflow/tfjs";

type ImageItem = {
  id: number;
  url: string;
  file?: File;
};

type Prediction = {
  className: string;
  probability: number;
};

type ImageDetections = {
  imageId: number;
  objects: Prediction[];
};

export default function MultiImageCompare() {
  const [images, setImages] = useState<ImageItem[]>([]);
  const [predictions, setPredictions] = useState<Record<number, Prediction[]>>(
    {}
  );
  const [loading, setLoading] = useState(false);
  const [modelLoaded, setModelLoaded] = useState(false);
  const imgRefs = useRef<Record<number, HTMLImageElement | null>>({});
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const modelRef = useRef<mobilenet.MobileNet | null>(null);

  useEffect(() => {
    // lazy load model in background so classify is faster later
    let mounted = true;
    (async () => {
      try {
        modelRef.current = await mobilenet.load();
        if (mounted) setModelLoaded(true);
      } catch (e) {
        console.error("Model load error:", e);
      }
    })();
    return () => {
      mounted = false;
      // revoke object URLs
      images.forEach((it) => URL.revokeObjectURL(it.url));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // drag & drop handlers
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const dt = e.dataTransfer;
    const files = Array.from(dt.files).filter((f) =>
      f.type.startsWith("image/")
    );
    addFiles(files);
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const onSelectFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter((f) =>
      f.type.startsWith("image/")
    );
    addFiles(files);
    e.currentTarget.value = "";
  };

  const addFiles = (files: File[]) => {
    if (!files.length) return;
    const newImages = files.map((file, idx) => ({
      id: Date.now() + idx,
      url: URL.createObjectURL(file),
      file,
    }));
    setImages((prev) => [...prev, ...newImages]);
    // reset predictions for added images
    setPredictions((p) => {
      const copy = { ...p };
      newImages.forEach((it) => (copy[it.id] = []));
      return copy;
    });
  };

  const clearAll = () => {
    images.forEach((it) => URL.revokeObjectURL(it.url));
    setImages([]);
    setPredictions({});
  };

  // MobileNet classify single element
  const classifyImage = async (el: HTMLImageElement) => {
    if (!modelRef.current) modelRef.current = await mobilenet.load();
    const model = modelRef.current!;
    const preds = await model.classify(el);
    // standardize to Prediction[]
    return preds.map((p) => ({
      className: p.className,
      probability: p.probability,
    })) as Prediction[];
  };

  // classify all uploaded images sequentially
  const handleClassifyAll = async () => {
    if (!images.length) return;
    setLoading(true);
    const resultMap: Record<number, Prediction[]> = {};
    try {
      if (!modelRef.current) {
        modelRef.current = await mobilenet.load();
        setModelLoaded(true);
      }
      for (const img of images) {
        const el = imgRefs.current[img.id];
        if (!el) {
          // wait briefly if image not yet mounted
          await new Promise((r) => setTimeout(r, 100));
        }
        const targetEl = imgRefs.current[img.id];
        if (!targetEl) continue;
        const preds = await classifyImage(targetEl);
        resultMap[img.id] = preds;
        // update progressively so UI shows progress
        setPredictions((prev) => ({ ...prev, [img.id]: preds }));
      }
    } catch (err) {
      console.error("Classify error:", err);
    } finally {
      setLoading(false);
    }
  };

  // Comparison utilities
  const buildDetections = (): ImageDetections[] =>
    images.map((img) => ({
      imageId: img.id,
      objects: predictions[img.id] || [],
    }));

  const findCommonObjects = (imgs: ImageDetections[]) => {
    if (imgs.length === 0) return [] as string[];
    const base = imgs[0].objects.map((o) => o.className);
    return base.filter((c) =>
      imgs.every((i) => i.objects.some((o) => o.className === c))
    );
  };

  const findDifferences = (imgs: ImageDetections[]) => {
    const all = new Set(imgs.flatMap((i) => i.objects.map((o) => o.className)));
    const result: Record<string, { presentIn: number[]; missingIn: number[] }> =
      {};
    all.forEach((cls) => {
      result[cls] = {
        presentIn: imgs
          .filter((i) => i.objects.some((o) => o.className === cls))
          .map((i) => i.imageId),
        missingIn: imgs
          .filter((i) => !i.objects.some((o) => o.className === cls))
          .map((i) => i.imageId),
      };
    });
    return result;
  };

  const findUniqueObjects = (imgs: ImageDetections[]) => {
    const map: Record<number, string[]> = {};
    imgs.forEach((img) => {
      const unique = img.objects
        .filter(
          (obj) =>
            imgs.filter((i) =>
              i.objects.some((o) => o.className === obj.className)
            ).length === 1
        )
        .map((o) => o.className);
      map[img.imageId] = unique;
    });
    return map;
  };

  const detections = buildDetections();
  const common = findCommonObjects(detections);
  const differences = findDifferences(detections);
  const unique = findUniqueObjects(detections);

  return (
    <div className="min-h-screen bg-[#020617] text-white p-8">
      <h1 className="text-3xl font-semibold text-center mb-8">
        Compare Images
      </h1>

      {/* Upload / Drop Zone */}
      <div
        ref={zoneRef}
        onDrop={onDrop}
        onDragOver={onDragOver}
        className={`max-w-3xl mx-auto rounded-xl p-6 mb-8 transition-all
          ${
            images.length
              ? "border-2 border-blue-600"
              : "border-2 border-dashed border-gray-600"
          }
          bg-gradient-to-b from-[#05060a] to-[#000814]`}
        aria-label="Drop files here"
      >
        <div className="flex flex-col md:flex-row items-center gap-6">
          <div className="flex-1 text-center">
            <p className="mb-4 text-gray-300">Drag & drop images here, or</p>

            <label
              className="inline-block px-6 py-2 bg-blue-600 hover:bg-blue-500 rounded-md cursor-pointer text-white font-medium"
              aria-hidden
            >
              Select Images
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={onSelectFiles}
              />
            </label>

            <p className="text-xs text-gray-400 mt-3">
              PNG, JPG, JPEG — Multiple selection supported
            </p>
          </div>

          <div className="flex-shrink-0 flex gap-3">
            <button
              onClick={handleClassifyAll}
              disabled={loading || !images.length}
              className="px-4 py-2 bg-green-600 hover:bg-green-500 rounded-md disabled:opacity-50"
            >
              {loading ? "Classifying..." : "Classify All"}
            </button>

            <button
              onClick={clearAll}
              disabled={!images.length}
              className="px-4 py-2 bg-red-600 hover:bg-red-500 rounded-md disabled:opacity-50"
            >
              Clear
            </button>
          </div>
        </div>
      </div>

      {/* Grid Previews + Predictions */}
      <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {images.map((img) => {
          const preds = predictions[img.id] || [];
          const classified = preds.length > 0;
          return (
            <div
              key={img.id}
              className={`relative rounded-xl overflow-hidden shadow-lg transition-all
                ${
                  classified
                    ? "border-4 border-green-500"
                    : "border border-gray-700"
                }
                bg-[#0d0101]`}
            >
              <img
                ref={(el) => (imgRefs.current[img.id] = el)}
                src={img.url}
                alt="uploaded"
                className="w-full h-48 object-cover"
                onLoad={() => {
                }}
              />

              <div className="p-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-sm text-gray-300 font-medium">Image</div>
                  <div className="text-xs text-gray-400">
                    {classified ? "Classified" : "Not classified"}
                  </div>
                </div>

                <div className="min-h-[56px]">
                  {classified ? (
                    preds.slice(0, 5).map((p, i) => (
                      <div key={i} className="text-sm text-blue-200">
                        {p.className}{" "}
                        <span className="text-xs text-gray-400">
                          ({(p.probability * 100).toFixed(1)}%)
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="text-sm text-gray-500">No predictions</div>
                  )}
                </div>

                <div className="flex gap-2 mt-3">
                  <button
                    onClick={async () => {
                      // classify a single image on demand
                      const el = imgRefs.current[img.id];
                      if (!el) return;
                      setLoading(true);
                      try {
                        const preds = await classifyImage(el);
                        setPredictions((prev) => ({
                          ...prev,
                          [img.id]: preds,
                        }));
                      } catch (err) {
                        console.error(err);
                      } finally {
                        setLoading(false);
                      }
                    }}
                    className="px-3 py-1 bg-indigo-600 rounded text-sm hover:bg-indigo-500"
                  >
                    Classify
                  </button>

                  <button
                    onClick={() => {
                      // remove single image
                      URL.revokeObjectURL(img.url);
                      setImages((prev) => prev.filter((x) => x.id !== img.id));
                      setPredictions((prev) => {
                        const copy = { ...prev };
                        delete copy[img.id];
                        return copy;
                      });
                    }}
                    className="px-3 py-1 bg-red-600 rounded text-sm hover:bg-red-500"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Comparison Summary */}
      <div className="max-w-6xl mx-auto mt-8 p-6 rounded-lg bg-[#030316] border border-gray-700">
        <h2 className="text-xl font-semibold mb-4">Comparison Summary</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <h3 className="text-sm font-medium text-gray-300 mb-2">
              Common across all images
            </h3>
            {common.length ? (
              common.map((c) => (
                <div key={c} className="text-sm text-blue-200">
                  {c}
                </div>
              ))
            ) : (
              <div className="text-sm text-gray-500">
                No common objects detected
              </div>
            )}
          </div>

          <div>
            <h3 className="text-sm font-medium text-gray-300 mb-2">
              Unique per image
            </h3>
            {Object.keys(unique).length ? (
              Object.entries(unique).map(([imgId, arr]) => (
                <div key={imgId} className="text-sm text-gray-200 mb-1">
                  <strong className="text-xs text-gray-400 mr-2">
                    Image {imgId}:
                  </strong>
                  {arr.length ? (
                    arr.join(", ")
                  ) : (
                    <span className="text-gray-500">—</span>
                  )}
                </div>
              ))
            ) : (
              <div className="text-sm text-gray-500">No data</div>
            )}
          </div>

          <div>
            <h3 className="text-sm font-medium text-gray-300 mb-2">
              Differences
            </h3>
            {Object.keys(differences).length ? (
              Object.entries(differences).map(([cls, info]) => (
                <div key={cls} className="text-sm text-gray-200 mb-1">
                  <strong className="text-xs text-blue-300 mr-2">{cls}:</strong>
                  <span className="text-xs text-gray-400">
                    present: [{(info as any).presentIn.join(", ")}]
                  </span>
                </div>
              ))
            ) : (
              <div className="text-sm text-gray-500">No data</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
