import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogBody,
  AlertDialogContent,
  AlertDialogFooter,
} from "./gluestack/alert-dialog";
import { Button, ButtonText } from "./gluestack/button";
import { Heading } from "./gluestack/heading";
import { Text } from "./gluestack/text";

// Asks before a change that can't be undone, such as clearing the scoreboard. Cancel is the quiet option.
export function ConfirmDialog({
  isOpen,
  title,
  body,
  action,
  onCancel,
  onConfirm,
}: {
  isOpen: boolean;
  title: string;
  body: string;
  action: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog isOpen={isOpen} onClose={onCancel}>
      <AlertDialogBackdrop />
      <AlertDialogContent
        testID="confirm-dialog"
        className="w-[90%] gap-2 rounded-[20px] border-0 bg-raised px-5 pt-5 pb-4"
      >
        <Heading size="lg" accessibilityRole="header">
          {title}
        </Heading>
        <AlertDialogBody>
          <Text className="leading-normal text-subtle-foreground">{body}</Text>
        </AlertDialogBody>
        <AlertDialogFooter className="mt-3 gap-2">
          <Button testID="confirm-cancel" variant="ghost" onPress={onCancel}>
            <ButtonText>Cancel</ButtonText>
          </Button>
          <Button
            testID="confirm-action"
            variant="outline"
            onPress={onConfirm}
            className="border-[1.5px] border-destructive bg-destructive-muted"
          >
            <ButtonText className="text-destructive-foreground">
              {action}
            </ButtonText>
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
