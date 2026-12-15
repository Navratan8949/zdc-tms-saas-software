"use client";
import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Send,
  Copy,
  Check,
  Phone,
  User,
  Share2,
  ExternalLink,
  MessageSquare,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { openWhatsApp, cleanPhoneForWhatsApp } from "@/lib/whatsapp-share";
import { sendWhatsAppNotification } from "@/service/notification.service";
import { toast } from "sonner";

export function WhatsAppShareModal({
  open,
  onOpenChange,
  title = "Share on WhatsApp",
  description = "",
  defaultPhone = "",
  initialPhone = "",
  partyPhone = "",
  partyName = "",
  consignorPhone = "",
  consigneePhone = "",
  consignorName = "",
  consigneeName = "",
  driverPhone = "",
  driverName = "",
  initialMessage = "",
  docType = "",
  docId = null,
  docNumber = "",
  triggerType = "",
}) {
  const [recipientType, setRecipientType] = useState("custom");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    setMessage(initialMessage || "");

    const directPhone = initialPhone || defaultPhone || partyPhone;
    if (consignorPhone) {
      setRecipientType("consignor");
      setPhone(consignorPhone);
    } else if (consigneePhone) {
      setRecipientType("consignee");
      setPhone(consigneePhone);
    } else if (driverPhone) {
      setRecipientType("driver");
      setPhone(driverPhone);
    } else if (directPhone) {
      setRecipientType("custom");
      setPhone(directPhone);
    } else {
      setRecipientType("custom");
      setPhone("");
    }
  }, [
    open,
    initialMessage,
    consignorPhone,
    consigneePhone,
    driverPhone,
    initialPhone,
    defaultPhone,
    partyPhone,
  ]);

  const handleSelectRecipient = (type) => {
    setRecipientType(type);
    if (type === "consignor") setPhone(consignorPhone || "");
    else if (type === "consignee") setPhone(consigneePhone || "");
    else if (type === "driver") setPhone(driverPhone || "");
    else if (type === "party") setPhone(partyPhone || initialPhone || "");
    else setPhone(defaultPhone || initialPhone || "");
  };

  const handleCopy = () => {
    if (!message) return;
    navigator.clipboard.writeText(message);
    setCopied(true);
    toast.success("Message copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSend = async () => {
    if (!phone) {
      toast.error("Please enter a valid mobile number.");
      return;
    }

    const cleaned = cleanPhoneForWhatsApp(phone);
    if (cleaned.length < 10) {
      toast.error("Mobile number must be at least 10 digits.");
      return;
    }

    try {
      setSending(true);

      // Log notification in database audit log
      let recipientRole = "OTHER";
      if (recipientType === "consignor") recipientRole = "CONSIGNOR";
      else if (recipientType === "consignee") recipientRole = "CONSIGNEE";
      else if (recipientType === "driver") recipientRole = "DRIVER";
      else if (recipientType === "party") recipientRole = "CUSTOMER";

      let recipientDisplayName = partyName || consignorName || consigneeName || driverName || "Customer";

      await sendWhatsAppNotification({
        docType: docType || "DOCUMENT",
        docId: docId || null,
        docNumber: docNumber || "",
        triggerType: triggerType || (docType ? `${docType}_NOTIFICATION` : "CUSTOM_ALERT"),
        recipient: {
          name: recipientDisplayName,
          phone: cleaned,
          role: recipientRole,
        },
        messageContent: message,
        channel: "WHATSAPP",
      });

      // Launch WhatsApp Web / App directly in browser
      openWhatsApp({ phone: cleaned, message });
      toast.success(`WhatsApp message logged & opened for ${cleaned}!`);
      onOpenChange(false);
    } catch (err) {
      console.warn("Notification logging warning (opening WhatsApp anyway):", err);
      openWhatsApp({ phone: cleaned, message });
      onOpenChange(false);
    } finally {
      setSending(false);
    }
  };

  const hasMultipleRecipients =
    Boolean(consignorPhone) ||
    Boolean(consigneePhone) ||
    Boolean(driverPhone) ||
    Boolean(partyPhone && consignorPhone);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 shadow-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5 text-base font-black text-slate-900">
            <div className="flex size-8 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-md shadow-emerald-600/30">
              <Share2 className="size-4" />
            </div>
            <span>{title}</span>
          </DialogTitle>
          {description && (
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">{description}</p>
          )}
        </DialogHeader>

        <div className="space-y-4 pt-2 text-xs">
          {/* Recipient Quick Selector */}
          {hasMultipleRecipients && (
            <div className="space-y-1.5">
              <Label className="text-[11px] font-extrabold text-slate-600 uppercase tracking-wider">
                Select Recipient
              </Label>
              <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
                {consignorPhone && (
                  <button
                    type="button"
                    onClick={() => handleSelectRecipient("consignor")}
                    className={`py-1.5 px-3 rounded-lg font-bold text-xs truncate transition ${
                      recipientType === "consignor"
                        ? "bg-white text-emerald-800 shadow-sm"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                    }`}
                  >
                    Sender (Consignor)
                  </button>
                )}
                {consigneePhone && (
                  <button
                    type="button"
                    onClick={() => handleSelectRecipient("consignee")}
                    className={`py-1.5 px-3 rounded-lg font-bold text-xs truncate transition ${
                      recipientType === "consignee"
                        ? "bg-white text-emerald-800 shadow-sm"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                    }`}
                  >
                    Receiver (Consignee)
                  </button>
                )}
                {driverPhone && (
                  <button
                    type="button"
                    onClick={() => handleSelectRecipient("driver")}
                    className={`py-1.5 px-3 rounded-lg font-bold text-xs truncate transition ${
                      recipientType === "driver"
                        ? "bg-white text-emerald-800 shadow-sm"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                    }`}
                  >
                    Pilot Driver
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleSelectRecipient("custom")}
                  className={`py-1.5 px-3 rounded-lg font-bold text-xs truncate transition ${
                    recipientType === "custom"
                      ? "bg-white text-emerald-800 shadow-sm"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                  }`}
                >
                  Custom Mobile
                </button>
              </div>
            </div>
          )}

          {/* Phone Number Input */}
          <div className="space-y-1.5">
            <Label className="text-[11px] font-extrabold text-slate-700 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Phone className="size-3 text-slate-400" />
                Recipient WhatsApp Mobile Number
              </span>
              <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                Auto +91 Formatted
              </span>
            </Label>
            <Input
              placeholder="e.g. 9829012345 or +919829012345"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="h-10 border-slate-200 font-mono text-xs font-bold text-slate-900 bg-white rounded-xl shadow-xs focus:ring-2 focus:ring-emerald-500/20"
            />
            {recipientType === "consignor" && consignorName && (
              <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
                <User className="size-3 text-slate-400" /> Sending to Consignor: <strong className="text-slate-800">{consignorName}</strong>
              </p>
            )}
            {recipientType === "consignee" && consigneeName && (
              <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
                <User className="size-3 text-slate-400" /> Sending to Consignee: <strong className="text-slate-800">{consigneeName}</strong>
              </p>
            )}
            {recipientType === "driver" && driverName && (
              <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
                <User className="size-3 text-slate-400" /> Sending to Pilot Driver: <strong className="text-slate-800">{driverName}</strong>
              </p>
            )}
            {partyName && !consignorName && (
              <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
                <User className="size-3 text-slate-400" /> Account: <strong className="text-slate-800">{partyName}</strong>
              </p>
            )}
          </div>

          {/* Formatted Message Preview */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-[11px] font-extrabold text-slate-700 flex items-center gap-1">
                <MessageSquare className="size-3 text-slate-400" />
                Message Content Preview
              </Label>
              <button
                type="button"
                onClick={handleCopy}
                className="text-[11px] font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 transition"
              >
                {copied ? (
                  <>
                    <CheckCircle2 className="size-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" />
                    <span>Copy Text</span>
                  </>
                )}
              </button>
            </div>
            <textarea
              rows={8}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 font-sans text-xs text-slate-800 leading-relaxed focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 sleek-scrollbar"
            />
            <p className="text-[10px] text-slate-400 italic">
              * Supports WhatsApp bold (*text*), italic (_text_), and emojis automatically.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-xl border-slate-200 text-xs font-bold"
            >
              Cancel
            </Button>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                onClick={handleSend}
                disabled={sending}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs gap-2 shadow-md shadow-emerald-600/20 px-4 h-9"
              >
                <Send className="size-3.5" />
                <span>{sending ? "Logging & Opening..." : "Open in WhatsApp"}</span>
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
