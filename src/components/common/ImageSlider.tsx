import { useState } from "react";
import {
  Image,
  ScrollView,
  Text,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";

interface ImageSliderProps {
  imageUrl?: string | null;
  height?: number;
  className?: string;
}

export function ImageSlider({
  imageUrl,
  height = 176,
  className = "",
}: ImageSliderProps) {
  const images = imageUrl
    ? imageUrl
        .split(",")
        .map((u) => u.trim())
        .filter(Boolean)
    : [];

  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);

  if (images.length === 0) return null;

  const hasMultiple = images.length > 1;

  const onLayout = (e: LayoutChangeEvent) => {
    const nextW = e.nativeEvent.layout.width;
    if (nextW > 0 && nextW !== width) {
      setWidth(nextW);
    }
  };

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width <= 0) return;
    const nextIdx = Math.round(e.nativeEvent.contentOffset.x / width);
    if (nextIdx >= 0 && nextIdx < images.length) {
      setIndex(nextIdx);
    }
  };

  return (
    <View
      onLayout={onLayout}
      style={{ height }}
      className={`relative w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800 ${className}`}
    >
      {width > 0 ? (
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onScrollEnd}
        >
          {images.map((uri, i) => (
            <Image
              key={`${uri}-${i}`}
              source={{ uri }}
              style={{ width, height }}
              resizeMode="cover"
            />
          ))}
        </ScrollView>
      ) : (
        <Image
          source={{ uri: images[0] }}
          style={{ width: "100%", height }}
          resizeMode="cover"
        />
      )}

      {hasMultiple ? (
        <View className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2.5 py-0.5">
          <Text className="text-[11px] font-semibold text-white">
            {index + 1} / {images.length}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

export default ImageSlider;
