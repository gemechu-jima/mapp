import { registerUser } from "@/services/auth.service";
import { Link, router } from "expo-router";
import { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { openOrDownloadPolicyPdf } from "@/utils/openPolicyPdf";
import { Download, FileText } from "lucide-react-native";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  View,
  ImageBackground,
  ScrollView,
} from "react-native";
import PublicHeader from "../../components/common/PublicHeader";
import { useTranslation } from "react-i18next";
import { translateUiText } from "@/i18n/uiTranslations";
import {
  TranslatedText as Text,
  TranslatedTextInput as TextInput,
} from "@/components/common/TranslatedText";

export default function RegisterScreen() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [agreedPrivacy, setAgreedPrivacy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const canRegister = agreedTerms && agreedPrivacy && !isLoading;

  const { i18n } = useTranslation();
  const notify = (message: string) => {
    const localized = translateUiText(message, i18n.language);
    if (Platform.OS === "web") window.alert(localized);
    else Alert.alert(translateUiText("Bingo", i18n.language), localized);
  };

  const handleRegister = async () => {
    if (!agreedTerms || !agreedPrivacy) {
      notify(
        "Please read and accept the Terms, Privacy, and Draw Policy first.",
      );
      return;
    }
    if (firstName.trim().length <= 3) {
      notify("First name must be greater than 3 characters.");
      return;
    }
    if (lastName.trim().length <= 3) {
      notify("Last name must be greater than 3 characters.");
      return;
    }

    const cleanPhone = phoneNumber.trim().replace(/[\s\-()]/g, "");
    const validPhoneNumber = /^(?:[79]\d{8}|0[79]\d{8}|\+?251[79]\d{8})$/;

    if (!validPhoneNumber.test(cleanPhone)) {
      notify(
        "Invalid phone number. Use 10 digits starting with 0 (e.g. 0912345678) or +251 / 251 (e.g. +251912345678).",
      );
      return;
    }
    const normalizedPhone = /^[79]\d{8}$/.test(cleanPhone)
      ? `+251${cleanPhone}`
      : cleanPhone;
    if (usePassword) {
      if (password.length < 6) {
        notify("Password must be at least 6 characters.");
        return;
      }
      if (password !== confirmPassword) {
        notify("Passwords do not match.");
        return;
      }
    }
    if (isLoading) return;
    setIsLoading(true);

    try {
      const response = await registerUser({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phoneNumber: normalizedPhone,
        ...(usePassword ? { password } : {}),
      } as any);

      if (response.success) {
        notify(
          response?.message ||
            "Registration successful. You get your Activation code via SMS. if not contact admin.",
        );
        router.replace("/auth/login");
      }
    } catch (error: any) {
      const status = error?.response?.status;
      const backendMessage = error?.response?.data?.message;

      if (status === 409) {
        notify(
          backendMessage ||
            "This phone number is already registered. Please log in.",
        );
        router.replace("/auth/login");
      } else {
        notify(
          backendMessage ||
            error?.message ||
            "Registration failed. Please try again.",
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ImageBackground
      source={require("../../../assets/images/cover.png")}
      resizeMode="cover"
      blurRadius={14}
      className="flex-1"
    >
      {/* Tint overlay so text & card always have crisp contrast */}
      <KeyboardAvoidingView
        className="flex-1 bg-slate-950/60 dark:bg-slate-950/75"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          className="flex-1 px-10"
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "center",
            paddingVertical: 32,
          }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Centered Frosted Card */}
          <View className="mx-auto w-full max-w-md rounded-3xl border border-white/20 bg-white/95 p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900/95">
            <PublicHeader />

            <Text className="mt-2 pb-1 text-center text-3xl font-bold text-slate-900 dark:text-white">
              Create Account
            </Text>
            <Text className="mb-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Register to reserve your lucky numbers
            </Text>

            {/* First Name */}
            <Text className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
              First Name
            </Text>
            <View className="mb-4 flex-row items-center rounded-xl border border-slate-300 bg-slate-50 px-3.5 dark:border-slate-700 dark:bg-slate-800">
              <Ionicons name="person-outline" size={18} color="#64748B" />
              <TextInput
                value={firstName}
                onChangeText={setFirstName}
                placeholder="Enter your first name"
                placeholderTextColor="#94A3B8"
                autoCapitalize="words"
                className="flex-1 px-3 py-3.5 text-slate-900 dark:text-white"
              />
            </View>

            {/* Last Name */}
            <Text className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
              Last Name
            </Text>
            <View className="mb-4 flex-row items-center rounded-xl border border-slate-300 bg-slate-50 px-3.5 dark:border-slate-700 dark:bg-slate-800">
              <Ionicons name="person-outline" size={18} color="#64748B" />
              <TextInput
                value={lastName}
                onChangeText={setLastName}
                placeholder="Enter your last name"
                placeholderTextColor="#94A3B8"
                autoCapitalize="words"
                className="flex-1 px-3 py-3.5 text-slate-900 dark:text-white"
              />
            </View>

            {/* Phone Number */}
            <Text className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
              Phone Number
            </Text>
            <View className="mb-6 flex-row items-center rounded-xl border border-slate-300 bg-slate-50 px-3.5 dark:border-slate-700 dark:bg-slate-800">
              <Ionicons name="call-outline" size={18} color="#64748B" />
              <TextInput
                value={phoneNumber}
                onChangeText={setPhoneNumber}
                placeholder="phone number"
                placeholderTextColor="#94A3B8"
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                importantForAutofill="yes"
                className="flex-1 px-3 py-3.5 text-slate-900 dark:text-white"
              />
            </View>

            {/* Optional Password Toggle */}
            <Pressable
              onPress={() => {
                setUsePassword((prev) => !prev);
                setPassword("");
                setConfirmPassword("");
              }}
              className="mb-3 flex-row items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-800/70"
            >
              <View className="flex-row items-center gap-2">
                <Ionicons
                  name="lock-closed-outline"
                  size={16}
                  color="#64748B"
                />
                <Text className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Set a password (optional)
                </Text>
              </View>
              <Ionicons
                name={usePassword ? "checkbox" : "square-outline"}
                size={20}
                color={usePassword ? "#2563EB" : "#94A3B8"}
              />
            </Pressable>

            {usePassword && (
              <View className="mb-4 gap-3">
                <View className="flex-row items-center rounded-xl border border-slate-300 bg-slate-50 px-3.5 dark:border-slate-700 dark:bg-slate-800">
                  <Ionicons
                    name="lock-closed-outline"
                    size={18}
                    color="#64748B"
                  />
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Password (min 6 characters)"
                    placeholderTextColor="#94A3B8"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    className="flex-1 px-3 py-3.5 text-slate-900 dark:text-white"
                  />
                  <Pressable
                    onPress={() => setShowPassword((prev) => !prev)}
                    hitSlop={8}
                    className="p-1"
                  >
                    <Ionicons
                      name={showPassword ? "eye-off-outline" : "eye-outline"}
                      size={18}
                      color="#64748B"
                    />
                  </Pressable>
                </View>
                <View className="flex-row items-center rounded-xl border border-slate-300 bg-slate-50 px-3.5 dark:border-slate-700 dark:bg-slate-800">
                  <Ionicons
                    name="lock-closed-outline"
                    size={18}
                    color="#64748B"
                  />
                  <TextInput
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    placeholder="Confirm Password"
                    placeholderTextColor="#94A3B8"
                    secureTextEntry={!showConfirmPassword}
                    className="flex-1 px-3 py-3.5 text-slate-900 dark:text-white"
                  />
                  <Pressable
                    onPress={() => setShowConfirmPassword((prev) => !prev)}
                    hitSlop={8}
                    className="p-1"
                  >
                    <Ionicons
                      name={
                        showConfirmPassword ? "eye-off-outline" : "eye-outline"
                      }
                      size={18}
                      color="#64748B"
                    />
                  </Pressable>
                </View>
              </View>
            )}

            {/* Terms, Privacy & Policy Checklist + One-Click PDF */}
            <View className="my-4 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
              {/* Tick 1 */}
              <Pressable
                onPress={() => setAgreedTerms((v) => !v)}
                className="mb-2.5 flex-row items-start gap-2.5"
              >
                <Ionicons
                  name={agreedTerms ? "checkbox" : "square-outline"}
                  size={20}
                  color={agreedTerms ? "#2563EB" : "#94A3B8"}
                />
                <Text className="flex-1 text-xs leading-5 text-slate-700 dark:text-slate-300">
                  I have read and agree to the Terms of Service and Draw & Fair
                  Play Policy.
                </Text>
              </Pressable>

              {/* Tick 2 */}
              <Pressable
                onPress={() => setAgreedPrivacy((v) => !v)}
                className="mb-3 flex-row items-start gap-2.5"
              >
                <Ionicons
                  name={agreedPrivacy ? "checkbox" : "square-outline"}
                  size={20}
                  color={agreedPrivacy ? "#2563EB" : "#94A3B8"}
                />
                <Text className="flex-1 text-xs leading-5 text-slate-700 dark:text-slate-300">
                  I agree to the Privacy Policy regarding my account and payment
                  verification.
                </Text>
              </Pressable>

              {/* One-click Read / Download PDF buttons */}
              <View className="flex-row gap-2 border-t border-slate-200 pt-2.5 dark:border-slate-800">
                <Pressable
                  onPress={() => void openOrDownloadPolicyPdf("view")}
                  className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 active:opacity-80 dark:border-slate-700 dark:bg-slate-900"
                >
                  <FileText size={14} color="#2563EB" />
                  <Text className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                    Read Policy PDF
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => void openOrDownloadPolicyPdf("download")}
                  className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 active:opacity-80 dark:border-slate-700 dark:bg-slate-900"
                >
                  <Download size={14} color="#64748B" />
                  <Text className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Download PDF
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Single Submit Button (enabled only when both checkboxes are ticked) */}
            <Pressable
              onPress={() => void handleRegister()}
              disabled={!canRegister}
              className={`rounded-xl py-4 shadow-md ${canRegister ? "bg-blue-600" : "bg-blue-400"} `}
            >
              <Text className="text-center text-base font-bold text-white">
                {isLoading ? "Registering..." : "Register"}
              </Text>
            </Pressable>

            <View className="mt-6 flex-row items-center justify-center">
              <Text className="text-sm text-slate-600 dark:text-slate-300">
                Already have an account?{" "}
              </Text>
              <Link
                href="/auth/login"
                className="text-sm font-bold text-blue-600 dark:text-blue-400"
              >
                Login
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
}
