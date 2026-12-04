import {
  Pressable,
  SafeAreaView,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useState } from "react";
import { router } from "expo-router";

type OptionSelectorProps = {
  label: string;
  value: string;
  options: string[];
  onSelect: (value: string) => void;
};

function OptionSelector({
  label,
  value,
  options,
  onSelect,
}: OptionSelectorProps) {
  const [open, setOpen] = useState(false);

  return (
    <View className="mb-5">
      <Text className="mb-2 text-sm font-bold text-gray-300">{label}</Text>

      <Pressable
        onPress={() => setOpen(!open)}
        className="flex-row items-center justify-between rounded-2xl border border-gray-700 bg-gray-900 px-4 py-4 active:opacity-70"
      >
        <Text
          className={
            value
              ? "text-base font-medium text-white"
              : "text-base text-gray-500"
          }
        >
          {value || `Select ${label.toLowerCase()}`}
        </Text>

        <Text className="text-lg text-gray-400">
          {open ? "▲" : "▼"}
        </Text>
      </Pressable>

      {open && (
        <View className="mt-2 overflow-hidden rounded-2xl border border-gray-700 bg-gray-900">
          {options.map((option) => (
            <Pressable
              key={option}
              onPress={() => {
                onSelect(option);
                setOpen(false);
              }}
              className="border-b border-gray-800 px-4 py-4 active:bg-gray-800"
            >
              <Text className="text-base text-white">{option}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

export default function CaptureSetupScreen() {
  const [stickerId, setStickerId] = useState("");
  const [physicalStickerId, setPhysicalStickerId] = useState("");

  const [stickerClass, setStickerClass] = useState("");
  const [attackType, setAttackType] = useState("");
  const [generation, setGeneration] = useState("");

  const [lighting, setLighting] = useState("");
  const [distance, setDistance] = useState("");
  const [angle, setAngle] = useState("");

  const [printer, setPrinter] = useState("");
  const [material, setMaterial] = useState("");

  const [captureId] = useState(() => `CAP-${Date.now()}`);
  const sessionId = `SES-${new Date()
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, "")}`;

  const canContinue =
    stickerId.trim() !== "" &&
    physicalStickerId.trim() !== "" &&
    stickerClass !== "" &&
    attackType !== "" &&
    generation !== "" &&
    lighting !== "" &&
    distance !== "" &&
    angle !== "" &&
    printer !== "" &&
    material !== "";

  const handleContinue = () => {
    if (!canContinue) {
      return;
    }

    const captureData = {
      captureId,
      sessionId,
      stickerId: stickerId.trim(),
      physicalStickerId: physicalStickerId.trim(),
      stickerClass,
      attackType,
      generation,
      lighting,
      distance,
      angle,
      printer,
      material,
      createdAt: new Date().toISOString(),
    };

    router.push({
      pathname: "/camera",
      params: {
        captureId,
        captureMetadata: JSON.stringify(captureData),
      },
    });
  };

  return (
    <SafeAreaView className="flex-1 bg-black">
 <ScrollView
  className="flex-1 "
  keyboardShouldPersistTaps="handled"
  showsVerticalScrollIndicator={true}
  nestedScrollEnabled={true}
  contentContainerStyle={{
    flexGrow: 1,
    paddingBottom: 120,
  }}
>
        {/* Header */}
        <View className="px-6 pb-4 pt-6">
          <Pressable
            onPress={() => router.back()}
            className="mb-6 self-start rounded-xl px-2 py-1 active:opacity-60"
          >
            <Text className="text-base font-bold text-gray-400">
              ← Back
            </Text>
          </Pressable>

          <Text className="text-sm font-bold uppercase tracking-widest text-gray-500">
            XAR Scanner
          </Text>

          <Text className="mt-2 text-3xl font-black text-white">
            Capture Setup
          </Text>

          <Text className="mt-2 text-base leading-6 text-gray-400">
            Enter the research metadata before capturing the sticker.
          </Text>
        </View>

        {/* Sticker Identity */}
        <View className="mx-6 mt-4 rounded-3xl border border-gray-800 bg-gray-950 p-5">
          <Text className="mb-5 text-xl font-black text-white">
            Sticker Identity
          </Text>

          <Text className="mb-2 text-sm font-bold text-gray-300">
            Sticker ID
          </Text>

          <TextInput
            value={stickerId}
            onChangeText={setStickerId}
            placeholder="Example: XAR-001"
            placeholderTextColor="#6b7280"
            autoCapitalize="characters"
            className="mb-5 rounded-2xl border border-gray-700 bg-gray-900 px-4 py-4 text-base text-white"
          />

          <Text className="mb-2 text-sm font-bold text-gray-300">
            Physical Sticker ID
          </Text>

          <TextInput
            value={physicalStickerId}
            onChangeText={setPhysicalStickerId}
            placeholder="Example: XAR-001-P003"
            placeholderTextColor="#6b7280"
            autoCapitalize="characters"
            className="rounded-2xl border border-gray-700 bg-gray-900 px-4 py-4 text-base text-white"
          />
        </View>

        {/* Classification */}
        <View className="mx-6 mt-5 rounded-3xl border border-gray-800 bg-gray-950 p-5">
          <Text className="mb-5 text-xl font-black text-white">
            Classification
          </Text>

          <OptionSelector
            label="Class"
            value={stickerClass}
            options={[
              "Genuine",
              "Xerox",
              "AI Fake",
              "Printer Fake",
              "Tampered",
              "Damaged",
              "Other",
            ]}
            onSelect={setStickerClass}
          />

          <OptionSelector
            label="Attack Type"
            value={attackType}
            options={[
              "None",
              "Xerox",
              "AI Generated",
              "Printer Reproduction",
              "Physical Tampering",
              "Damage",
              "Unknown",
            ]}
            onSelect={setAttackType}
          />

          <OptionSelector
            label="Generation"
            value={generation}
            options={[
              "Original",
              "Xerox Gen 1",
              "Xerox Gen 2",
              "Xerox Gen 3",
              "Unknown",
            ]}
            onSelect={setGeneration}
          />
        </View>

        {/* Capture Conditions */}
        <View className="mx-6 mt-5 rounded-3xl border border-gray-800 bg-gray-950 p-5">
          <Text className="mb-5 text-xl font-black text-white">
            Capture Conditions
          </Text>

          <OptionSelector
            label="Lighting"
            value={lighting}
            options={[
              "Indoor",
              "Daylight",
              "Sunlight",
              "Artificial Light",
              "Low Light",
              "Mixed Light",
            ]}
            onSelect={setLighting}
          />

          <OptionSelector
            label="Distance"
            value={distance}
            options={[
              "10 cm",
              "15 cm",
              "20 cm",
              "25 cm",
              "30 cm",
              "Other",
            ]}
            onSelect={setDistance}
          />

          <OptionSelector
            label="Capture Angle"
            value={angle}
            options={[
              "0° / Straight",
              "5°",
              "10°",
              "15°",
              "20°",
              "Other",
            ]}
            onSelect={setAngle}
          />
        </View>

        {/* Print Information */}
        <View className="mx-6 mt-5 rounded-3xl border border-gray-800 bg-gray-950 p-5">
          <Text className="mb-5 text-xl font-black text-white">
            Print Information
          </Text>

          <OptionSelector
            label="Printer"
            value={printer}
            options={[
              "Original Manufacturer",
              "Laser Printer",
              "Inkjet Printer",
              "Xerox Machine",
              "Unknown",
              "Other",
            ]}
            onSelect={setPrinter}
          />

          <OptionSelector
            label="Paper / Material"
            value={material}
            options={[
              "XAR Standard Paper",
              "Matte",
              "Glossy",
              "Sticker Paper",
              "Card Stock",
              "Unknown",
              "Other",
            ]}
            onSelect={setMaterial}
          />
        </View>

        {/* Automatic Metadata */}
        <View className="mx-6 mt-5 rounded-3xl border border-gray-800 bg-gray-950 p-5">
          <Text className="mb-4 text-xl font-black text-white">
            Session Information
          </Text>

          <View className="mb-3 flex-row items-center justify-between">
            <Text className="text-sm text-gray-500">Capture ID</Text>

            <Text className="max-w-[60%] text-right text-sm font-bold text-gray-300">
              {captureId}
            </Text>
          </View>

          <View className="flex-row items-center justify-between">
            <Text className="text-sm text-gray-500">Session ID</Text>

            <Text className="max-w-[60%] text-right text-sm font-bold text-gray-300">
              {sessionId}
            </Text>
          </View>
        </View>

        {/* Continue */}
        <View className="mx-6 mt-6">
          <Pressable
            disabled={!canContinue}
            onPress={handleContinue}
            className={`rounded-2xl px-5 py-5 ${
              canContinue ? "bg-white" : "bg-gray-800"
            }`}
          >
            <Text
              className={`text-center text-lg font-black ${
                canContinue ? "text-black" : "text-gray-500"
              }`}
            >
              Continue to Camera →
            </Text>
          </Pressable>

          {!canContinue && (
            <Text className="mt-3 text-center text-xs text-gray-600">
              Complete all fields to continue.
            </Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}