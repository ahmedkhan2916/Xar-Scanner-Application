import { Pressable, SafeAreaView, ScrollView, Text, View } from "react-native";
import { Link } from "expo-router";

export default function HomeScreen() {
  return (
    <SafeAreaView className="flex-1 bg-black">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* Header */}
        <View className="px-6 pt-44">
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="text-3xl font-black tracking-widest text-white">
                XAR
              </Text>

              <Text className="mt-1 text-sm font-medium text-gray-400">
                Physical Authentication Research
              </Text>
            </View>

            {/* R&D Status */}
            <View className="flex-row items-center rounded-full border border-green-900 bg-green-950 px-3 py-2">
              <View className="mr-2 h-2 w-2 rounded-full bg-green-500" />

              <Text className="text-xs font-bold text-green-400">
                R&D MODE
              </Text>
            </View>
          </View>
        </View>

        {/* Main Card */}
        <View className="mx-6 mt-10 rounded-3xl border border-gray-800 bg-gray-950 p-6">
          <Text className="text-sm font-semibold uppercase tracking-widest text-gray-500">
            XAR Scanner
          </Text>

          <Text className="mt-3 text-4xl font-black text-white">
            Data Capture
          </Text>

          <Text className="mt-4 text-base leading-6 text-gray-400">
            Capture controlled sticker images for XAR's forensic and
            anti-counterfeit research dataset.
          </Text>

          {/* Start Capture Button */}
          <Link href="/capture-setup" asChild>
            <Pressable className="mt-8 rounded-2xl bg-white px-5 py-5 active:opacity-70">
            <View className="flex-row items-center justify-between">
              <View>
                <Text className="text-lg font-black text-black">
                  Start New Capture
                </Text>

                <Text className="mt-1 text-sm text-gray-600">
                  Begin sticker data collection
                </Text>
              </View>

              <Text className="text-2xl font-black text-black">→</Text>
            </View>
            </Pressable>
          </Link>
        </View>

        {/* Capture Workflow */}
        <View className="mx-6 mt-6">
          <Text className="mb-4 text-lg font-bold text-white">
            Capture Workflow
          </Text>

          <View className="flex-row">
            <WorkflowCard
              number="01"
              title="Capture"
              description="Camera image"
            />

            <WorkflowCard
              number="02"
              title="Analyze"
              description="400 regions"
            />

            <WorkflowCard
              number="03"
              title="Store"
              description="Dataset"
            />
          </View>
        </View>

        {/* R&D Statistics */}
        <View className="mx-6 mt-8">
          <Text className="mb-4 text-lg font-bold text-white">
            R&D Dataset
          </Text>

          <View className="flex-row gap-3">
            <StatCard value="0" label="Captures" />
            <StatCard value="0" label="Stickers" />
            <StatCard value="0" label="Sessions" />
          </View>
        </View>

        {/* Information */}
        <View className="mx-6 mt-8 rounded-2xl border border-gray-800 bg-gray-950 p-5">
          <Text className="text-base font-bold text-white">
            XAR Research System
          </Text>

          <Text className="mt-2 text-sm leading-5 text-gray-500">
            This application is currently being used for controlled R&D data
            collection. Camera normalization, regional analysis and server
            processing will be connected in upcoming versions.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/* ----------------------------- */
/* Workflow Card                  */
/* ----------------------------- */

function WorkflowCard({
  number,
  title,
  description,
}: {
  number: string;
  title: string;
  description: string;
}) {
  return (
    <View className="mr-3 flex-1 rounded-2xl border border-gray-800 bg-gray-950 p-4">
      <Text className="text-xs font-black tracking-widest text-gray-600">
        {number}
      </Text>

      <Text className="mt-3 text-base font-bold text-white">
        {title}
      </Text>

      <Text className="mt-1 text-xs text-gray-500">
        {description}
      </Text>
    </View>
  );
}

/* ----------------------------- */
/* Statistics Card                */
/* ----------------------------- */

function StatCard({
  value,
  label,
}: {
  value: string;
  label: string;
}) {
  return (
    <View className="flex-1 rounded-2xl border border-gray-800 bg-gray-950 p-4">
      <Text className="text-2xl font-black text-white">{value}</Text>

      <Text className="mt-1 text-xs font-medium text-gray-500">
        {label}
      </Text>
    </View>
  );
}