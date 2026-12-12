import {
  TranslatedText as Text,
  TranslatedTextInput as TextInput,
} from "@/components/common/TranslatedText";
import AppButton from "@/components/ui/AppButton";
import { requestPasswordReset, resetPassword } from "@/services/auth.service";
import { router } from "expo-router";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Phone,
  ShieldCheck,
} from "lucide-react-native";
import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";

const validPhoneNumber = /^(?:0[79]\d{8}|\+?251[79]\d{8})$/;
const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordScreen() {
  const [step, setStep] = useState<"REQUEST" | "RESET">("REQUEST");
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [devCodeHint, setDevCodeHint] = useState<string | null>(null);

  const notify = (title: string, message: string) => {
    if (Platform.OS === "web") {
      window.alert(`${title}\n${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  const handleRequestCode = async () => {
    const clean = identifier.trim();
    if (!clean) {
      notify("Required", "Enter your registered phone number or email.");
      return;
    }

    if (!validPhoneNumber.test(clean) && !validEmail.test(clean)) {
      notify(
        "Invalid format",
        "Enter a valid Ethiopian phone number (e.g. 0911223344 or +251911223344) or email address.",
      );
      return;
    }

    try {
      setLoading(true);
      const res = await requestPasswordReset(clean);
      // If backend returns a debug/dev OTP while SMS gateway is in test mode
      if (res?.resetCode || res?.code) {
        setDevCodeHint(String(res.resetCode || res.code));
      }
      setStep("RESET");
      notify(
        "Verification code sent",
        res?.message || "Check your SMS or email for the 6-digit reset code.",
      );
    } catch (error: any) {
      notify(
        "Request failed",
        error?.response?.data?.message ||
          error?.message ||
          "Could not send reset code. Please check your account details.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!code.trim() || code.trim().length < 4) {
      notify("Invalid code", "Enter the verification code you received.");
      return;
    }

    if (newPassword.length < 6) {
      notify("Weak password", "New password must be at least 6 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      notify("Mismatch", "New password and confirmation do not match.");
      return;
    }

    try {
      setLoading(true);
      const res = await resetPassword({
        identifier,
        code,
        newPassword,
      });

      const successMsg =
        res?.message || "Your password has been reset. You can now log in.";

      if (Platform.OS === "web") {
        window.alert(successMsg);
        router.replace("/auth/login");
      } else {
        Alert.alert("Password Updated", successMsg, [
          { text: "Go to Login", onPress: () => router.replace("/auth/login") },
        ]);
      }
    } catch (error: any) {
      notify(
        "Reset failed",
        error?.response?.data?.message ||
          error?.message ||
          "Invalid or expired code. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1 bg-slate-50 dark:bg-slate-950"
    >
      <ScrollView
        contentContainerStyle={{
          padding: 24,
          paddingTop: 56,
          paddingBottom: 40,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable
          onPress={() =>
            step === "RESET" ? setStep("REQUEST") : router.back()
          }
          className="mb-6 flex-row items-center self-start rounded-xl bg-white p-3 dark:bg-slate-900"
        >
          <ArrowLeft size={20} color="#64748b" />
          <Text className="ml-2 font-semibold text-slate-700 dark:text-white">
            {step === "RESET" ? "Change Phone / Email" : "Back to Login"}
          </Text>
        </Pressable>

        <View className="mb-6">
          <View className="mb-3 h-12 w-12 items-center justify-center rounded-2xl bg-blue-600/10">
            <KeyRound size={24} color="#2563EB" />
          </View>
          <Text className="text-2xl font-bold text-slate-900 dark:text-white">
            Forgot Password
          </Text>
          <Text className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {step === "REQUEST"
              ? "Enter your registered phone number or email to receive a password reset code."
              : `Enter the verification code sent to ${identifier.trim()} and choose a new password.`}
          </Text>
        </View>

        <View className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          {step === "REQUEST" ? (
            <>
              <Text className="mb-1.5 text-sm font-semibold text-slate-700 dark:text-slate-300">
                Phone Number *
              </Text>
              <View className="mb-4 flex-row items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 dark:border-slate-700 dark:bg-slate-950">
                <Phone size={18} color="#64748b" />
                <TextInput
                  value={identifier}
                  onChangeText={setIdentifier}
                  placeholder="09XX or +2519XX or 07XX or +2517XX "
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  className="ml-2.5 flex-1 py-3.5 text-slate-900 dark:text-white"
                />
              </View>

              <AppButton
                title={loading ? "Sending Code..." : "Send Reset Code"}
                onPress={() => void handleRequestCode()}
                loading={loading}
                disabled={loading}
              />
            </>
          ) : (
            <>
              {devCodeHint ? (
                <View className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/40">
                  <Text className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                    Verification Code: {devCodeHint}
                  </Text>
                </View>
              ) : null}

              <Text className="mb-1.5 text-sm font-semibold text-slate-700 dark:text-slate-300">
                Verification Code *
              </Text>
              <View className="mb-4 flex-row items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 dark:border-slate-700 dark:bg-slate-950">
                <ShieldCheck size={18} color="#2563EB" />
                <TextInput
                  value={code}
                  onChangeText={setCode}
                  placeholder="6-digit code"
                  placeholderTextColor="#94a3b8"
                  keyboardType="number-pad"
                  maxLength={8}
                  className="ml-2.5 flex-1 py-3.5 font-mono text-base tracking-widest text-slate-900 dark:text-white"
                />
              </View>

              <Text className="mb-1.5 text-sm font-semibold text-slate-700 dark:text-slate-300">
                New Password *
              </Text>
              <View className="mb-4 flex-row items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 dark:border-slate-700 dark:bg-slate-950">
                <TextInput
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="Minimum 6 characters"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry={!showPassword}
                  className="flex-1 py-3.5 text-slate-900 dark:text-white"
                />
                <Pressable
                  onPress={() => setShowPassword((v) => !v)}
                  className="p-1.5"
                >
                  {showPassword ? (
                    <EyeOff size={18} color="#64748b" />
                  ) : (
                    <Eye size={18} color="#64748b" />
                  )}
                </Pressable>
              </View>

              <Text className="mb-1.5 text-sm font-semibold text-slate-700 dark:text-slate-300">
                Confirm New Password *
              </Text>
              <View className="mb-5 flex-row items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 dark:border-slate-700 dark:bg-slate-950">
                <TextInput
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Re-enter new password"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry={!showPassword}
                  className="flex-1 py-3.5 text-slate-900 dark:text-white"
                />
              </View>

              <AppButton
                title={loading ? "Updating Password..." : "Reset Password"}
                onPress={() => void handleResetPassword()}
                loading={loading}
                disabled={loading}
              />

              <Pressable
                onPress={() => void handleRequestCode()}
                disabled={loading}
                className="mt-4 items-center py-2"
              >
                <Text className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                  Didn't receive a code? Resend
                </Text>
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
