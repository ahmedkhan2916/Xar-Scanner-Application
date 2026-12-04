import { router, useLocalSearchParams } from "expo-router";
import { Pressable, Text, View } from "react-native";

export default function CaptureReviewScreen() {
  const { captureId } = useLocalSearchParams<{
    captureId?: string;
  }>();

  return (
    <View className="flex-1 justify-center gap-5 bg-black px-6">
      <Text className="text-center text-2xl font-bold text-white">Sticker saved</Text>
      <Text className="text-center text-gray-300" selectable>
        Server capture ID: {captureId}
      </Text>
      <Pressable
        onPress={() => router.back()}
        className="items-center rounded-2xl bg-white py-4"
      >
        <Text className="font-bold text-black">Done</Text>
      </Pressable>
    </View>
  );
}
