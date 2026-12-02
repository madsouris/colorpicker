import { Button, Dialog } from 'glisse';

const WelcomeModal = ({ open, onStart }) => {
  return (
    <Dialog
      data-testid="welcome-modal"
      open={open}
      onOpenChange={(next) => {
        if (!next) onStart();
      }}
      dismissible={false}
      title={
        <span className="flex items-center gap-3">
          <img src="/favicon.svg" alt="" className="h-10 w-10 shrink-0" />
          <span>Welcome to ColorPalette.Gen!</span>
        </span>
      }
      description="Pick a color formula, then press Start. Regenerate with the button or the space key, lock the colors you like, and click any HEX or RGB value to copy it."
      actions={
        <Button data-testid="start-button" variant="filled" onClick={onStart}>
          Start
        </Button>
      }
    />
  );
};

export default WelcomeModal;
