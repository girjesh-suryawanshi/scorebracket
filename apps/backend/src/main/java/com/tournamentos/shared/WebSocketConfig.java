package com.tournamentos.shared;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

import java.util.ArrayList;
import java.util.List;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private final ObjectProvider<SessionAuthenticationResolver> resolverProvider;

    public WebSocketConfig(ObjectProvider<SessionAuthenticationResolver> resolverProvider) {
        this.resolverProvider = resolverProvider;
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry config) {
        config.enableSimpleBroker("/topic");
        config.setApplicationDestinationPrefixes("/app");
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws").setAllowedOriginPatterns("*");
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(new ChannelInterceptor() {
            @Override
            public Message<?> preSend(Message<?> message, MessageChannel channel) {
                StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
                if (accessor != null && StompCommand.CONNECT.equals(accessor.getCommand()) && accessor.getUser() == null) {
                    String authHeader = accessor.getFirstNativeHeader(HttpHeaders.AUTHORIZATION);
                    if (authHeader != null && authHeader.regionMatches(true, 0, "Bearer ", 0, 7)) {
                        String token = authHeader.substring(7).trim();
                        SessionAuthenticationResolver resolver = resolverProvider.getIfAvailable();
                        if (!token.isEmpty() && resolver != null) {
                            resolver.resolveSessionToken(token).ifPresent(principal -> {
                                List<SimpleGrantedAuthority> authorities = new ArrayList<>();
                                if (principal.roleCode() != null) {
                                    authorities.add(new SimpleGrantedAuthority("ROLE_" + principal.roleCode()));
                                }
                                principal.permissions().forEach(p -> authorities.add(new SimpleGrantedAuthority(p)));
                                accessor.setUser(new UsernamePasswordAuthenticationToken(principal, null, authorities));
                            });
                        }
                    }
                }
                return message;
            }
        });
    }
}
