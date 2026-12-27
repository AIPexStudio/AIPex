import type {
  AgentEvent,
  AgentMetrics,
  AIPex,
  Context,
} from "@aipexstudio/aipex-core";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChatAdapter } from "../adapters/chat-adapter";
import type {
  ChatbotEventHandlers,
  ChatConfig,
  ChatStatus,
  ContextItem,
  UIMessage,
} from "../types";

export interface UseChatOptions {
  /** Chat configuration */
  config?: ChatConfig;
  /** Event handlers */
  handlers?: ChatbotEventHandlers;
}

export interface UseChatReturn {
  /** Current messages */
  messages: UIMessage[];
  /** Current chat status */
  status: ChatStatus;
  /** Current session ID */
  sessionId: string | null;
  /** Latest token metrics from the most recent execution */
  metrics: AgentMetrics | null;
  /** Send a new message */
  sendMessage: (
    text: string,
    files?: File[],
    contexts?: ContextItem[],
  ) => Promise<void>;
  /** Continue the conversation */
  continueConversation: (text: string) => Promise<void>;
  /** Interrupt current operation */
  interrupt: () => Promise<void>;
  /** Reset the chat */
  reset: () => void;
  /** Regenerate last response */
  regenerate: () => Promise<void>;
  /** Set messages directly */
  setMessages: (messages: UIMessage[]) => void;
  /** Load a persisted conversation and synchronize its backing session ID */
  loadConversation: (
    messages: UIMessage[],
    nextSessionId?: string | null,
  ) => void;
}

/**
 * useChat - A headless hook for managing chat state with an AIPex agent
 *
 * This hook provides all the state and actions needed to build a chat UI,
 * without any rendering logic. It uses the ChatAdapter to convert
 * AgentEvents into UIMessages.
 *
 * @example
 * ```tsx
 * const agent = AIPex.create({ model, tools });
 *
 * function MyChatUI() {
 *   const {
 *     messages,
 *     status,
 *     sendMessage,
 *     interrupt,
 *     reset
 *   } = useChat(agent);
 *
 *   return (
 *     <div>
 *       {messages.map(m => <Message key={m.id} message={m} />)}
 *       <Input onSubmit={sendMessage} />
 *     </div>
 *   );
 * }
 * ```
 */
function toHydrationItems(messages: UIMessage[]) {
  const items: Array<
    | { type: "message"; role: "user"; content: string }
    | {
        type: "message";
        role: "assistant";
        status: "completed";
        content: Array<{ type: "output_text"; text: string }>;
      }
  > = [];

  for (const msg of messages) {
    if (msg.role !== "user" && msg.role !== "assistant") continue;
    const text = msg.parts
      .filter((p): p is { type: "text"; text: string } => p.type === "text")
      .map((p) => p.text)
      .join("\n")
      .trim();
    if (!text) continue;
    if (msg.role === "user") {
      items.push({ type: "message", role: "user", content: text });
    } else {
      items.push({
        type: "message",
        role: "assistant",
        status: "completed",
        content: [{ type: "output_text", text }],
      });
    }
  }
  return items;
}

export function useChat(
  agent: AIPex | undefined,
  options: UseChatOptions = {},
): UseChatReturn {
  const { config, handlers } = options;

  // State
  const [messages, setMessages] = useState<UIMessage[]>(
    config?.initialMessages ?? [],
  );
  const [status, setStatus] = useState<ChatStatus>("idle");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<AgentMetrics | null>(null);

  // Refs for stable callbacks
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  const configRef = useRef(config);
  configRef.current = config;

  const sessionIdRef = useRef<string | null>(sessionId);
  sessionIdRef.current = sessionId;

  const needsHydrationRef = useRef(false);
  const activeGeneratorRef = useRef<AsyncGenerator<AgentEvent> | null>(null);
  const prevAgentRef = useRef<AIPex | undefined>(agent);

  // When the agent instance changes (e.g. model switch), reset the sessionId
  // so subsequent messages create a fresh session on the new agent, but
  // preserve existing UI messages so the conversation history stays visible.
  useEffect(() => {
    if (agent && prevAgentRef.current && agent !== prevAgentRef.current) {
      sessionIdRef.current = null;
      setSessionId(null);
      setMetrics(null);
      needsHydrationRef.current = true;
    }
    prevAgentRef.current = agent;
  }, [agent]);

  // Create adapter with callbacks
  const adapter = useMemo(() => {
    return new ChatAdapter({
      onMessagesUpdate: (newMessages) => {
        setMessages(newMessages);
        // Find the last assistant message for the callback
        const lastAssistant = newMessages
          .filter((m) => m.role === "assistant")
          .pop();
        if (lastAssistant) {
          handlersRef.current?.onResponseReceived?.(lastAssistant);
        }
      },
      onStatusChange: (newStatus) => {
        setStatus(newStatus);
        handlersRef.current?.onStatusChange?.(newStatus);
      },
    });
  }, []);

  // Initialize adapter with initial messages
  useEffect(() => {
    if (config?.initialMessages) {
      adapter.setMessages(config.initialMessages);
    }
  }, [adapter, config?.initialMessages]);

  // Process agent events
  const processAgentEvents = useCallback(
    async (eventGenerator: AsyncGenerator<AgentEvent>) => {
      activeGeneratorRef.current = eventGenerator;
      try {
        for await (const event of eventGenerator) {
          // Handle session creation
          if (
            event.type === "session_created" ||
            event.type === "session_resumed"
          ) {
            sessionIdRef.current = event.sessionId;
            setSessionId(event.sessionId);
          }

          if (event.type === "tool_call_start") {
            handlersRef.current?.onToolExecute?.(event.toolName, event.params);
          }

          if (event.type === "tool_call_complete") {
            handlersRef.current?.onToolComplete?.(event.toolName, event.result);
          }

          if (event.type === "tool_call_error" || event.type === "error") {
            handlersRef.current?.onError?.(event.error);
          }

          // Handle metrics update – show latest completion metrics (not cumulative)
          if (event.type === "metrics_update") {
            setMetrics(event.metrics);
            handlersRef.current?.onMetricsUpdate?.(
              event.metrics,
              event.sessionId,
            );
          }

          // Process the event through adapter
          adapter.processEvent(event);
        }
      } catch (error) {
        handlersRef.current?.onError?.(error as Error);
        adapter.setStatus("error");
      } finally {
        if (activeGeneratorRef.current === eventGenerator) {
          activeGeneratorRef.current = null;
        }
      }
    },
    [adapter],
  );

  const resolveEffectiveSessionId = useCallback(
    async (
      currentAgent: AIPex,
      priorMessages: UIMessage[],
    ): Promise<string | undefined> => {
      let effectiveSessionId = sessionIdRef.current ?? undefined;
      const cm = currentAgent.getConversationManager?.();

      if (effectiveSessionId && typeof cm?.getSession === "function") {
        const existing = await cm.getSession(effectiveSessionId);
        if (!existing) {
          effectiveSessionId = undefined;
          sessionIdRef.current = null;
          setSessionId(null);
          if (
            priorMessages.some(
              (m) => m.role === "user" || m.role === "assistant",
            )
          ) {
            needsHydrationRef.current = true;
          }
        }
      }

      if (
        !effectiveSessionId &&
        needsHydrationRef.current &&
        typeof cm?.createSession === "function" &&
        typeof cm?.saveSession === "function"
      ) {
        const items = toHydrationItems(priorMessages);
        if (items.length > 0) {
          const hydrated = await cm.createSession();
          await hydrated.addItems(items);
          await cm.saveSession(hydrated);
          effectiveSessionId = hydrated.id;
          sessionIdRef.current = hydrated.id;
          setSessionId(hydrated.id);
        }
      }

      needsHydrationRef.current = false;
      return effectiveSessionId;
    },
    [],
  );

  // Send a new message
  const sendMessage = useCallback(
    async (
      text: string,
      files?: File[],
      contexts?: ContextItem[],
    ): Promise<void> => {
      if (!agent) {
        console.warn("useChat: agent is not initialized");
        return;
      }

      if (!text.trim() && !files?.length && !contexts?.length) {
        return;
      }

      const priorMessages = adapter.getMessages();

      // Add user message to adapter
      const userMessage = adapter.addUserMessage(text, files, contexts);
      handlersRef.current?.onMessageSent?.(userMessage);
      adapter.setStatus("submitted");

      // Convert ContextItem to core Context type
      const coreContexts: Context[] | undefined = contexts?.map((ctx) => ({
        id: ctx.id,
        type: ctx.type as Context["type"],
        providerId: "ui-selected",
        label: ctx.label,
        value: ctx.value,
        metadata: ctx.metadata,
        timestamp: Date.now(),
      }));

      const effectiveSessionId = await resolveEffectiveSessionId(
        agent,
        priorMessages,
      );

      const events = agent.chat(text, {
        sessionId: effectiveSessionId,
        contexts: coreContexts,
      });
      await processAgentEvents(events);
    },
    [adapter, agent, resolveEffectiveSessionId, processAgentEvents],
  );

  // Continue conversation (for multi-turn without creating new user message)
  const continueConversation = useCallback(
    async (text: string): Promise<void> => {
      if (!agent) {
        console.warn("useChat: agent is not initialized");
        return;
      }

      if (!sessionIdRef.current) {
        // No session, start new
        await sendMessage(text);
        return;
      }

      const priorMessages = adapter.getMessages();

      // Add user message
      const userMessage = adapter.addUserMessage(text);
      handlersRef.current?.onMessageSent?.(userMessage);

      adapter.setStatus("submitted");

      const effectiveSessionId = await resolveEffectiveSessionId(
        agent,
        priorMessages,
      );

      // Continue conversation
      const events = agent.chat(text, { sessionId: effectiveSessionId });
      await processAgentEvents(events);
    },
    [
      adapter,
      agent,
      resolveEffectiveSessionId,
      processAgentEvents,
      sendMessage,
    ],
  );

  // Interrupt current operation
  const interrupt = useCallback(async (): Promise<void> => {
    const generator = activeGeneratorRef.current;
    if (generator && typeof generator.return === "function") {
      await generator.return(undefined);
    }
    activeGeneratorRef.current = null;
    adapter.setStatus("idle");
  }, [adapter]);

  // Reset chat
  const reset = useCallback((): void => {
    const currentSessionId = sessionIdRef.current;
    if (currentSessionId && agent) {
      void agent.getConversationManager()?.deleteSession(currentSessionId);
    }
    activeGeneratorRef.current = null;
    sessionIdRef.current = null;
    needsHydrationRef.current = false;
    setSessionId(null);
    setMetrics(null);
    adapter.reset(configRef.current?.initialMessages ?? []);
  }, [adapter, agent]);

  // Regenerate last response
  const regenerate = useCallback(async (): Promise<void> => {
    if (!agent) {
      console.warn("useChat: agent is not initialized");
      return;
    }

    // Remove last assistant message from UI
    const removed = adapter.removeLastAssistantMessage();
    if (!removed) return;

    // Find the last user message
    const currentMessages = adapter.getMessages();
    const lastUserMessage = currentMessages
      .filter((m) => m.role === "user")
      .pop();

    if (!lastUserMessage) return;

    // Get the text from the last user message
    const textPart = lastUserMessage.parts.find((p) => p.type === "text");
    const text = textPart?.type === "text" ? textPart.text : "";

    if (sessionId && text) {
      // Roll back the session so the agent doesn't see the old assistant turn
      await agent.rollbackLastAssistantTurn(sessionId);

      adapter.setStatus("submitted");
      const events = agent.chat(text, { sessionId });
      await processAgentEvents(events);
    }
  }, [adapter, agent, sessionId, processAgentEvents]);

  // Set messages directly (UI-only updates such as inline auth prompts)
  const setMessagesDirectly = useCallback(
    (newMessages: UIMessage[]): void => {
      adapter.setMessages(newMessages);
    },
    [adapter],
  );

  // Load a persisted conversation and synchronize its backing session ID
  const loadConversation = useCallback(
    (newMessages: UIMessage[], nextSessionId: string | null = null): void => {
      activeGeneratorRef.current = null;
      sessionIdRef.current = nextSessionId;
      setSessionId(nextSessionId);
      setMetrics(null);
      needsHydrationRef.current = newMessages.some(
        (m) => m.role === "user" || m.role === "assistant",
      );
      adapter.setMessages(newMessages);
    },
    [adapter],
  );

  return {
    messages,
    status,
    sessionId,
    metrics,
    sendMessage,
    continueConversation,
    interrupt,
    reset,
    regenerate,
    setMessages: setMessagesDirectly,
    loadConversation,
  };
}
