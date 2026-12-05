import { errorDisplayMessage } from "@t3tools/client-runtime/errors";
import { videoMimeType } from "@t3tools/shared/video";
import { T, useGT, useMessages } from "gt-react-native";
import { useEffect } from "react";
import { Modal, Platform, Pressable, StatusBar, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppActivityIndicator } from "./AppActivityIndicator";
import { SymbolView } from "./AppSymbol";
import { useLocalAttachmentPreview } from "../../lib/localAttachmentPreview";
import { usePreviewPresentation, videoPreviewKey } from "../../lib/previewPresentation";
import { fullscreenVideoClosed, fullscreenVideoOpened } from "../../lib/videoAudioSession";
import { useMediaActions } from "../../state/mediaActions";
import { type AttachPreviewFile, type MediaActionsSource } from "../../lib/mediaActionsSource";
import {
  mediaVideoPreviewUri,
  mediaVideoThumbnailKey,
  type LocalVideoPreviewSource,
  type MediaVideoPreviewSource,
  type VideoPreviewSource,
} from "../../lib/videoPreviewSource";
import { useAssetUrlState, useRefreshAssetUrl } from "../../state/assets";
import { usePreparedConnection } from "../../state/session";
import { AppText } from "./AppText";
import { MediaPreviewHeader } from "../MediaPreviewHeader";
import { MediaVideoPlayer } from "../MediaVideoPlayer";

export type { VideoPreviewSource } from "../../lib/videoPreviewSource";

interface PlaybackState {
  readonly uri: string | null;
  readonly resolvePlaybackUri?: () => Promise<string | null>;
  readonly unavailable: boolean;
  readonly unavailableDetail?: string | undefined;
  readonly error: string | null;
  readonly actionsSource: MediaActionsSource | undefined;
}

function fallbackMediaActionsSource(source: MediaVideoPreviewSource): MediaActionsSource {
  const base = { name: source.name, mimeType: source.mimeType };
  return "uri" in source
    ? { ...base, uri: source.uri }
    : { ...base, environmentId: source.environmentId, resource: source.resource };
}

function withoutSourceIdentifier(
  source: MediaActionsSource | undefined,
): MediaActionsSource | undefined {
  if (!source || !("sourceIdentifier" in source)) return source;
  const { sourceIdentifier: _omitted, ...rest } = source;
  return rest;
}

function useMediaPlayback(source: MediaVideoPreviewSource): PlaybackState {
  const environmentId = "environmentId" in source ? source.environmentId : null;
  const resource = "resource" in source ? source.resource : null;
  const connection = usePreparedConnection(environmentId);
  const asset = useAssetUrlState(environmentId, resource);
  const gt = useGT();
  const refreshAssetUrl = useRefreshAssetUrl(environmentId, resource);
  const uri = mediaVideoPreviewUri(source, asset._tag === "Success" ? asset.url : null);
  return {
    uri,
    ...(resource !== null
      ? { resolvePlaybackUri: async () => mediaVideoPreviewUri(source, await refreshAssetUrl()) }
      : {}),
    unavailable:
      uri === null &&
      environmentId !== null &&
      (connection._tag === "None" || asset._tag === "Failure"),
    unavailableDetail:
      asset._tag === "Failure" && asset.reason === "missing-file-access"
        ? gt`This connection cannot read host files. Pair again with a new link to view it.`
        : undefined,
    error: null,
    // Drop any sourceIdentifier from the underlying screen so iPad share popovers anchor inside the modal.
    actionsSource: withoutSourceIdentifier(
      source.actionsSource ?? fallbackMediaActionsSource(source),
    ),
  };
}

function useLocalPlayback(source: LocalVideoPreviewSource): PlaybackState {
  const gt = useGT();
  const messages = useMessages();
  const { attachment } = source;
  const preview = useLocalAttachmentPreview(attachment);
  const { uri } = preview;
  const error = preview.error
    ? errorDisplayMessage(preview.error, messages) || gt`Could not load this video.`
    : null;
  const mimeType = videoMimeType(attachment) ?? attachment.mimeType;
  return {
    uri,
    unavailable: error !== null,
    error,
    actionsSource: uri === null ? undefined : { name: attachment.name, mimeType, uri },
  };
}

function MediaPreviewModal(props: {
  readonly source: MediaVideoPreviewSource;
  readonly onRequestClose: () => void;
  readonly onAttachFile?: AttachPreviewFile | undefined;
}) {
  return (
    <OpenVideoPreviewModal
      name={props.source.name}
      thumbnailKey={mediaVideoThumbnailKey(props.source)}
      playback={useMediaPlayback(props.source)}
      onRequestClose={props.onRequestClose}
      onAttachFile={props.onAttachFile}
    />
  );
}

function LocalPreviewModal(props: {
  readonly source: LocalVideoPreviewSource;
  readonly onRequestClose: () => void;
}) {
  return (
    <OpenVideoPreviewModal
      name={props.source.attachment.name}
      thumbnailKey={`local:${props.source.attachment.id}`}
      playback={useLocalPlayback(props.source)}
      onRequestClose={props.onRequestClose}
    />
  );
}

function OpenVideoPreviewModal(props: {
  readonly name: string;
  readonly thumbnailKey: string;
  readonly playback: PlaybackState;
  readonly onRequestClose: () => void;
  readonly onAttachFile?: AttachPreviewFile | undefined;
}) {
  const gt = useGT();
  const { playback } = props;
  const insets = useSafeAreaInsets();
  const mediaActions = useMediaActions(playback.actionsSource, props.onRequestClose, {
    onAttachFile: props.onAttachFile,
  });
  const saveToLibrary = mediaActions.actions.find(({ id }) => id === "save-to-library");
  const shareAction = mediaActions.actions.find(({ id }) => id === "save");

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- notifies background inline audio/video players to pause while this fullscreen modal is open
  useEffect(() => {
    fullscreenVideoOpened();
    return () => fullscreenVideoClosed();
  }, []);

  const savedLabel =
    Platform.OS === "ios"
      ? gt`Saved to Photos`
      : gt({ context: "confirmation after saving media" })`Saved`;

  return (
    <Modal
      visible
      animationType="fade"
      presentationStyle="fullScreen"
      onRequestClose={props.onRequestClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <StatusBar barStyle="light-content" />
      <View
        className="flex-1 bg-black"
        style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
      >
        <MediaPreviewHeader
          title={props.name}
          media={mediaActions}
          closeAccessibilityLabel={gt`Close video`}
          onClose={props.onRequestClose}
        />
        {playback.uri === null && !playback.unavailable ? (
          <View className="flex-1 items-center justify-center gap-3 px-6">
            <AppActivityIndicator color="#ffffff" />
            <AppText className="text-sm text-white/80">
              <T>Loading video...</T>
            </AppText>
          </View>
        ) : playback.uri === null && playback.unavailable ? (
          <View className="flex-1 items-center justify-center gap-3 px-6">
            <AppText className="text-center text-sm text-white/80">
              {playback.unavailableDetail
                ? gt`Video unavailable. ${{ detail: playback.unavailableDetail }}`
                : gt`Video unavailable`}
            </AppText>
            {playback.resolvePlaybackUri && !playback.unavailableDetail ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={gt`Retry video`}
                onPress={() => void playback.resolvePlaybackUri?.()}
                className="min-h-[44px] justify-center rounded-xl bg-white/15 px-4 active:opacity-70 android:min-h-[48px]"
              >
                <AppText className="font-t3-medium text-sm text-white">
                  <T>Retry</T>
                </AppText>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <MediaVideoPlayer
            uri={playback.uri}
            resolvePlaybackUri={playback.resolvePlaybackUri}
            name={props.name}
            thumbnailKey={props.thumbnailKey}
            unavailable={playback.unavailable}
            unavailableDetail={playback.unavailableDetail}
            paused={mediaActions.sharing}
            expanded
            autoPlay
          />
        )}
        {playback.error ? (
          <AppText accessibilityRole="alert" className="px-4 pb-3 text-sm text-white/80">
            {playback.error}
          </AppText>
        ) : null}
        {saveToLibrary ? (
          <View className="mx-4 my-3 flex-row items-center gap-2">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={mediaActions.saved ? savedLabel : saveToLibrary.title}
              accessibilityState={{
                disabled: playback.uri === null || Boolean(saveToLibrary.disabled),
                busy: mediaActions.saving,
              }}
              disabled={playback.uri === null || saveToLibrary.disabled}
              onPress={saveToLibrary.run}
              className="min-h-[48px] flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-white/15 px-4 active:opacity-70"
            >
              {mediaActions.saving ? (
                <AppActivityIndicator size="small" color="#ffffff" />
              ) : (
                <SymbolView
                  name={mediaActions.saved ? "checkmark" : "tray.and.arrow.down"}
                  size={18}
                  tintColor="#ffffff"
                  type="monochrome"
                />
              )}
              <AppText className="font-t3-medium text-base text-white">
                {mediaActions.saved ? savedLabel : saveToLibrary.title}
              </AppText>
            </Pressable>
            {shareAction ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={shareAction.title}
                accessibilityState={{
                  disabled: playback.uri === null || Boolean(shareAction.disabled),
                  busy: mediaActions.sharing,
                }}
                disabled={playback.uri === null || shareAction.disabled}
                onPress={shareAction.run}
                className="min-h-[48px] min-w-[48px] items-center justify-center rounded-xl bg-white/15 px-4 active:opacity-70"
              >
                {mediaActions.sharing ? (
                  <AppActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <SymbolView
                    name="square.and.arrow.up"
                    size={18}
                    tintColor="#ffffff"
                    type="monochrome"
                  />
                )}
              </Pressable>
            ) : null}
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={gt`Save or share video`}
            accessibilityState={{
              disabled: playback.uri === null || mediaActions.sharing,
              busy: mediaActions.sharing,
            }}
            disabled={playback.uri === null || mediaActions.sharing}
            onPress={mediaActions.share}
            className="mx-4 my-3 min-h-[48px] flex-row items-center justify-center gap-2 rounded-xl bg-white/15 px-4 active:opacity-70"
          >
            {mediaActions.sharing ? (
              <AppActivityIndicator size="small" color="#ffffff" />
            ) : (
              <SymbolView
                name="square.and.arrow.up"
                size={18}
                tintColor="#ffffff"
                type="monochrome"
              />
            )}
            <AppText className="font-t3-medium text-base text-white">
              {mediaActions.sharing ? gt`Opening share sheet...` : gt`Save or share video`}
            </AppText>
          </Pressable>
        )}
      </View>
    </Modal>
  );
}

export function VideoPreviewModal(props: {
  readonly source: VideoPreviewSource | null;
  readonly onRequestClose: () => void;
  readonly onAttachFile?: AttachPreviewFile | undefined;
}) {
  usePreviewPresentation(
    props.source === null ? null : videoPreviewKey(props.source),
    props.onRequestClose,
  );
  const { source } = props;
  if (source === null) return null;
  return source.type === "local" ? (
    <LocalPreviewModal
      key={videoPreviewKey(source)}
      source={source}
      onRequestClose={props.onRequestClose}
    />
  ) : (
    <MediaPreviewModal
      key={videoPreviewKey(source)}
      source={source}
      onRequestClose={props.onRequestClose}
      onAttachFile={props.onAttachFile}
    />
  );
}
