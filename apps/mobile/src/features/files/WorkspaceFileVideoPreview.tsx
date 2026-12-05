import { useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useBarOverlap } from "../../components/ui/useBarInset";
import { VideoPreviewModal } from "../../components/ui/VideoPreviewModal";
import { MediaVideoPlayer } from "../../components/MediaVideoPlayer";
import type { MediaVideoPreviewSource } from "../../lib/videoPreviewSource";

export function WorkspaceFileVideoPreview(props: {
  readonly name: string;
  readonly thumbnailKey: string;
  readonly uri: string | null;
  readonly source: MediaVideoPreviewSource | null;
  readonly resolvePlaybackUri: () => Promise<string | null>;
}) {
  const uri = props.uri;
  const barOverlap = useBarOverlap();
  const insets = useSafeAreaInsets();
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const expandedVideo = expandedKey === props.thumbnailKey ? props.source : null;

  return (
    <View
      className="flex-1 items-center justify-center bg-sheet px-4 pt-4"
      style={{ marginTop: barOverlap, paddingBottom: Math.max(insets.bottom, 16) }}
    >
      <MediaVideoPlayer
        uri={uri}
        resolvePlaybackUri={props.resolvePlaybackUri}
        name={props.name}
        thumbnailKey={props.thumbnailKey}
        fitToVideo
        hideMoreActions
        actionsSource={props.source?.actionsSource}
        onExpand={props.source ? () => setExpandedKey(props.thumbnailKey) : undefined}
      />
      <VideoPreviewModal source={expandedVideo} onRequestClose={() => setExpandedKey(null)} />
    </View>
  );
}
