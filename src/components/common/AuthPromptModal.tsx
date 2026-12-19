import { router } from "expo-router";
import { LogIn, X } from "lucide-react-native";
import { Modal, Pressable, View } from "react-native";
import { TranslatedText as Text } from "./TranslatedText";

interface AuthPromptModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  message?: string;
}

export function AuthPromptModal({
  visible,
  onClose,
  title = "Sign in required",
  message = "Please sign in to continue with this action.",
}: AuthPromptModalProps) {
  const handleSignIn = () => {
    onClose();
    router.push("/auth/login");
  };

  const handleRegister = () => {
    onClose();
    router.push("/auth/register");
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        onPress={onClose}
        className="flex-1 items-center justify-center bg-black/60 p-4"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="relative w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close"
            className="absolute right-4 top-4 rounded-lg p-1"
          >
            <X size={18} color="#94a3b8" />
          </Pressable>

          <Text className="pr-8 text-lg font-bold text-slate-900 dark:text-white">
            {title}
          </Text>
          <Text className="mt-1.5 text-sm leading-5 text-slate-600 dark:text-slate-300">
            {message}
          </Text>

          <View className="mt-5 gap-2.5">
            <Pressable
              onPress={handleSignIn}
              className="flex-row items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3"
            >
              <LogIn size={16} color="#ffffff" />
              <Text className="text-sm font-semibold text-white">Sign In</Text>
            </Pressable>

            <Pressable
              onPress={handleRegister}
              className="items-center justify-center rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-700"
            >
              <Text className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Create Account
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export default AuthPromptModal;
