package com.tournamentos.scoring;

import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Manages public SSE streams for live tournament scoreboards alongside STOMP fan-out.
 */
@Service
public class ScoringStreamService {

    private final Map<String, List<SseEmitter>> emittersBySlug = new ConcurrentHashMap<>();

    public SseEmitter subscribePublicStream(String slug) {
        SseEmitter emitter = new SseEmitter(0L);
        emittersBySlug.computeIfAbsent(slug, k -> new CopyOnWriteArrayList<>()).add(emitter);
        emitter.onCompletion(() -> remove(slug, emitter));
        emitter.onTimeout(() -> remove(slug, emitter));
        emitter.onError(ex -> remove(slug, emitter));
        try {
            emitter.send(SseEmitter.event().name("connected").data("{\"slug\":\"" + slug + "\"}"));
        } catch (IOException ignored) {
            remove(slug, emitter);
        }
        return emitter;
    }

    public void broadcastSlug(String slug, Object payload) {
        if (slug == null) return;
        List<SseEmitter> list = emittersBySlug.get(slug);
        if (list == null || list.isEmpty()) return;
        for (SseEmitter emitter : list) {
            try {
                emitter.send(SseEmitter.event().name("score-update").data(payload));
            } catch (IOException ex) {
                remove(slug, emitter);
            }
        }
    }

    private void remove(String slug, SseEmitter emitter) {
        List<SseEmitter> list = emittersBySlug.get(slug);
        if (list != null) {
            list.remove(emitter);
        }
    }
}
