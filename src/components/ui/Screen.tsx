import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { translateUiText } from "@/i18n/uiTranslations";
import AppButton from "./AppButton";
import { TranslatedText as Text } from "@/components/common/TranslatedText";
export default function Screen({
  title,
  subtitle,
  children,
  back = false,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  back?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { i18n } = useTranslation();

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-slate-50 dark:bg-slate-950"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        className="flex-1 bg-slate-50 dark:bg-slate-950"
        contentContainerStyle={{
          padding: 20,
          paddingTop: 20,
          paddingBottom: Math.max(40, insets.bottom + 20),
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="mb-6 flex-row items-start gap-3">
          {back ? (
            <AppButton
              title={translateUiText("Back", i18n.language)}
              variant="secondary"
              icon={<ArrowLeft size={16} color="#64748b" />}
              onPress={() => router.back()}
              className="px-3"
            />
          ) : null}
          <View className="flex-1">
            <Text className="text-2xl font-bold text-slate-900 dark:text-white">
              {title}
            </Text>
            {subtitle ? (
              <Text className="mt-2 text-sm leading-5 text-slate-500 dark:text-slate-400">
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
