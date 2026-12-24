import { listAttachments } from "../../../src/features/attachments/service.ts";
import { friendlyDay } from "../../../src/lib/period.ts";
import { openFile } from "@/lib/open-file";
import { useRead } from "@/lib/query";
import { today } from "@/lib/today";
import { Card, Empty, Item, SubHead } from "@/ui/kit";
import { Loaded, Screen, StaleNote } from "@/ui/screen";
import { toast } from "@/ui/toast";

export default function Files() {
  const read = useRead(["files"], listAttachments);
  return (
    <Screen reads={[read]}>
      <SubHead title="Receipts and files" />
      <StaleNote reads={[read]} />
      <Loaded read={read}>
        {(files) =>
          files.length === 0 ? (
            <Empty
              icon="clip"
              title="No files yet"
              text="Add a photo of a receipt while adding a transaction, or share one to this app."
            />
          ) : (
            <Card style={{ paddingVertical: 6 }}>
              {files.map((file) => (
                <Item
                  key={file.id}
                  icon="clip"
                  title={file.title}
                  note={
                    file.createdAt
                      ? friendlyDay(file.createdAt, today())
                      : undefined
                  }
                  onPress={() =>
                    void openFile(file).catch(() =>
                      toast("That file could not be opened.", { bad: true }),
                    )
                  }
                />
              ))}
            </Card>
          )
        }
      </Loaded>
    </Screen>
  );
}
