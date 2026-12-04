
import {
  Pressable,
  SafeAreaView,
  Text,
  View,
  ActivityIndicator,
} from "react-native";

import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
} from "expo-camera";

import { useEffect, useRef, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { sendSticker } from "@/api/sticker_detection_contour";

type Stage = "corners" | "qr" | "ready";

export default function CameraScreen() {
  const cameraRef = useRef<CameraView>(null);

  const [permission, requestPermission] = useCameraPermissions();

  const [stage, setStage] = useState<Stage>("corners");
  const [torch, setTorch] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [hint, setHint] = useState(
    "Center the sticker and keep all four XAR corner markers visible."
  );

  const [cameraReady, setCameraReady] = useState(false);
  const [autoScan, setAutoScan] = useState(true);
  const [qrCode, setQrCode] = useState("");
  const finalUpload = useRef<AbortController | null>(null);

  const { captureId, captureMetadata } = useLocalSearchParams<{
    captureId?: string;
    captureMetadata?: string;
  }>();

  useEffect(() => {
    if (!cameraReady || stage !== "corners" || !autoScan) return;

    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;

    async function checkFrame() {
      setCapturing(true);
      const timeout = setTimeout(() => controller.abort(), 10_000);
      try {
        const photo = await cameraRef.current?.takePictureAsync({ quality: 0.55 });
        if (disposed) return;
        if (controller.signal.aborted) throw new Error("Capture timed out.");
        if (!photo?.uri) throw new Error("Camera did not return an image.");

        const result = await sendSticker(photo.uri, "shape", controller.signal);
        if (disposed) return;
        if (controller.signal.aborted) throw new Error("Capture timed out.");

        if (result.detected) {
          setHint("All four XAR corner markers found. Aim at the center QR code.");
          setStage("qr");
          return;
        }

        setHint("Center the sticker and keep all four XAR corner markers visible.");
        timer = setTimeout(checkFrame, 1500);
      } catch (error) {
        if (disposed) return;
        const message = controller.signal.aborted
          ? "Corner detection timed out."
          : error instanceof Error ? error.message : "Corner detection failed.";
        setHint(message);
        setAutoScan(false);
      } finally {
        clearTimeout(timeout);
        if (!disposed) setCapturing(false);
      }
    }

    let disposed = false;
    timer = setTimeout(checkFrame, 700);
    return () => {
      disposed = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [autoScan, cameraReady, stage]);

  useEffect(() => () => {
    const upload = finalUpload.current;
    finalUpload.current = null;
    upload?.abort();
  }, []);

  function handleBarcodeScanned(result: BarcodeScanningResult) {
    if (stage !== "qr" || !result.data) return;
    setQrCode(result.data);
    setStage("ready");
    setHint("Center the full sticker again, then tap Capture Sticker.");
  }

  async function handleFinalCapture() {
    if (!cameraReady || !cameraRef.current || finalUpload.current || stage !== "ready") return;

    const controller = new AbortController();
    finalUpload.current = controller;
    setCapturing(true);
    setHint("Checking and saving this capture?");
    const timeout = setTimeout(() => controller.abort(), 60_000);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 1 });
      if (!photo?.uri) throw new Error("Camera did not return an image.");

      if (controller.signal.aborted) throw new Error("Capture timed out.");
      const metadata = captureMetadata ? JSON.parse(captureMetadata) : {};
      const result = await sendSticker(photo.uri, "detect", controller.signal, {
        ...metadata,
        qrCode,
      });
      if (!result.detected || !result.capture_id || !result.normalized_image_available) {
        throw new Error("The server did not confirm a normalized capture.");
      }

      router.replace({
        pathname: "./capture-review",
        params: { captureId: result.capture_id },
      });
    } catch (error) {
      if (finalUpload.current !== controller) return;
      setHint(controller.signal.aborted
        ? "The server took too long to confirm the capture."
        : error instanceof Error ? error.message : "Could not save the capture.");
    } finally {
      clearTimeout(timeout);
      if (finalUpload.current === controller) {
        finalUpload.current = null;
        setCapturing(false);
      }
    }
  }

  // ---------------------------------------
  // PERMISSION LOADING
  // ---------------------------------------

  if (!permission) {
    return (
      <View className="flex-1 items-center justify-center bg-black">
        <ActivityIndicator size="large" color="white" />
        <Text className="mt-4 text-white">
          Preparing camera...
        </Text>
      </View>
    );
  }

  // ---------------------------------------
  // PERMISSION REQUEST
  // ---------------------------------------

  if (!permission.granted) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-black px-6">
        <Text className="text-center text-3xl font-black text-white">
          Camera Access
        </Text>

        <Text className="mt-4 text-center text-base text-gray-400">
          XAR needs camera access to scan your physical sticker.
        </Text>

        <Pressable
          onPress={requestPermission}
          className="mt-8 rounded-2xl bg-white px-8 py-4"
        >
          <Text className="font-black text-black">
            Allow Camera
          </Text>
        </Pressable>

        <Pressable
          onPress={() => router.back()}
          className="mt-4 px-6 py-3"
        >
          <Text className="font-bold text-gray-400">
            Cancel
          </Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  // ---------------------------------------
  // STAGE TEXT
  // ---------------------------------------

  const stageTitle =
    stage === "corners"
      ? "Detect Sticker Corners"
      : stage === "qr"
      ? "Detect QR Code"
      : "Ready to Capture";

  // ---------------------------------------
  // CAMERA UI
  // ---------------------------------------

  return (
    <View className="flex-1 bg-black">

      <CameraView
        ref={cameraRef}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
        }}
        onCameraReady={() => setCameraReady(true)}
        onMountError={({ message }) => {
          setCameraReady(false);
          setHint(message);
        }}
        facing="back"
        enableTorch={torch}
        autofocus="on"
        barcodeScannerSettings={{
          barcodeTypes: ["qr"],
        }}
        onBarcodeScanned={
          stage === "qr"
            ? handleBarcodeScanned
            : undefined
        }
      />

      {/* Camera overlay */}
      <View className="absolute inset-0 bg-black/25" />

      <SafeAreaView className="flex-1">

        {/* TOP BAR */}
        <View className="flex-row items-center justify-between px-5 pt-4">

          <Pressable
            onPress={() => router.back()}
            className="rounded-full bg-black/70 px-4 py-2"
          >
            <Text className="font-bold text-white">
              ← Back
            </Text>
          </Pressable>

          <View className="rounded-full bg-black/70 px-4 py-2">
            <Text className="text-xs font-bold text-white">
              XAR SCANNER
            </Text>
          </View>

          <Pressable
            onPress={() => setTorch(!torch)}
            className="rounded-full bg-black/70 px-4 py-2"
          >
            <Text className="text-lg">
              {torch ? "🔦" : "💡"}
            </Text>
          </Pressable>

        </View>

        {/* SCANNER AREA */}
        <View className="flex-1 items-center justify-center px-6">

          <View className="w-full max-w-[380px]">

            {/* SCAN INSTRUCTIONS */}
            <View className="mb-5 items-center">

              <View className="rounded-2xl bg-black/80 px-5 py-4">

                <Text className="text-center text-lg font-black text-white">
                  {stageTitle}
                </Text>

                <Text className="mt-2 text-center text-sm text-gray-300">
                  {hint}
                </Text>

                {capturing && (
                  <View className="mt-3 flex-row items-center justify-center">
                    <ActivityIndicator color="white" />
                    <Text className="ml-2 text-xs text-white">
                      Processing...
                    </Text>
                  </View>
                )}

              </View>

            </View>

            {/* SCANNER FRAME */}
            <View className="aspect-square w-full">

              {/* TOP LEFT */}
              <View className="absolute left-0 top-0 h-12 w-12 border-l-4 border-t-4 border-white" />

              {/* TOP RIGHT */}
              <View className="absolute right-0 top-0 h-12 w-12 border-r-4 border-t-4 border-white" />

              {/* BOTTOM LEFT */}
              <View className="absolute bottom-0 left-0 h-12 w-12 border-b-4 border-l-4 border-white" />

              {/* BOTTOM RIGHT */}
              <View className="absolute bottom-0 right-0 h-12 w-12 border-b-4 border-r-4 border-white" />

              {/* QR FRAME */}
              {stage === "qr" && (
                <View className="absolute left-[25%] top-[25%] h-[50%] w-[50%] border-2 border-green-400" />
              )}

              {/* SCANNING HINT */}
              {stage === "corners" && (
                <View className="absolute inset-0 items-center justify-center">
                  <Text className="rounded-full bg-black/70 px-4 py-2 text-xs font-bold text-white">
                    Align sticker here
                  </Text>
                </View>
              )}

            </View>

          </View>

        </View>

        {/* BOTTOM CONTROLS */}
        <View className="px-6 pb-8">

          {/* STAGE INDICATORS */}
          <View className="mb-6 flex-row justify-center gap-5">

            <StageIndicator
              number="1"
              label="Corners"
              active={stage === "corners"}
              complete={stage !== "corners"}
            />

            <StageIndicator
              number="2"
              label="QR"
              active={stage === "qr"}
              complete={stage === "ready"}
            />

            <StageIndicator
              number="3"
              label="Capture"
              active={stage === "ready"}
              complete={false}
            />

          </View>

          {stage === "corners" && !autoScan && (
            <Pressable
              onPress={() => setAutoScan(true)}
              className="items-center rounded-2xl bg-white py-5"
            >
              <Text className="text-lg font-black text-black">Retry Corner Detection</Text>
            </Pressable>
          )}

          {/* STAGE 2 BUTTON */}
          {stage === "qr" && (
            <View className="items-center rounded-2xl bg-gray-800 py-5">
              <Text className="text-center font-bold text-white">
                Point camera at the QR code
              </Text>
              <Text className="mt-1 text-xs text-gray-400">
                Waiting for QR detection...
              </Text>
            </View>
          )}

          {/* STAGE 3 BUTTON */}
          {stage === "ready" && (
            <Pressable
              disabled={capturing || !cameraReady}
              onPress={handleFinalCapture}
              className="items-center rounded-2xl bg-green-500 py-5"
            >
              <Text className="text-lg font-black text-black">
                {capturing
                  ? "Capturing..."
                  : "✓ Capture Sticker"}
              </Text>
            </Pressable>
          )}

          <Text className="mt-3 text-center text-xs text-gray-500">
            Capture ID: {captureId ?? "Unknown"}
          </Text>

        </View>

      </SafeAreaView>
    </View>
  );
}

// ---------------------------------------
// STAGE INDICATOR COMPONENT
// ---------------------------------------

function StageIndicator({
  number,
  label,
  active,
  complete,
}: {
  number: string;
  label: string;
  active: boolean;
  complete: boolean;
}) {
  return (
    <View className="items-center">

      <View
        className={`h-9 w-9 items-center justify-center rounded-full border-2 ${
          complete
            ? "border-green-500 bg-green-500"
            : active
            ? "border-white bg-white"
            : "border-gray-600 bg-gray-900"
        }`}
      >
        <Text
          className={`text-sm font-black ${
            complete || active
              ? "text-black"
              : "text-gray-500"
          }`}
        >
          {complete ? "✓" : number}
        </Text>
      </View>

      <Text className="mt-1 text-[10px] font-bold text-gray-400">
        {label}
      </Text>

    </View>
  );
}

