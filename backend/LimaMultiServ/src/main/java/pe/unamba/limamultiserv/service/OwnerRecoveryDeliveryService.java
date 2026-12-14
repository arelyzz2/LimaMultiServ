package pe.unamba.limamultiserv.service;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class OwnerRecoveryDeliveryService {
    private final JavaMailSender mailSender;
    private final HttpClient httpClient = HttpClient.newHttpClient();
    private final String mailFrom;
    private final String twilioAccountSid;
    private final String twilioAuthToken;
    private final String twilioFromNumber;

    public OwnerRecoveryDeliveryService(
            JavaMailSender mailSender,
            @Value("${app.recovery.email.from:}") String mailFrom,
            @Value("${app.recovery.twilio.account-sid:}") String twilioAccountSid,
            @Value("${app.recovery.twilio.auth-token:}") String twilioAuthToken,
            @Value("${app.recovery.twilio.from-number:}") String twilioFromNumber) {
        this.mailSender = mailSender;
        this.mailFrom = mailFrom;
        this.twilioAccountSid = twilioAccountSid;
        this.twilioAuthToken = twilioAuthToken;
        this.twilioFromNumber = twilioFromNumber;
    }

    public boolean isConfigured(boolean email) {
        return email
                ? !mailFrom.isBlank()
                : !twilioAccountSid.isBlank() && !twilioAuthToken.isBlank()
                        && !twilioFromNumber.isBlank();
    }

    public void sendEmail(String destination, String code) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(mailFrom);
        message.setTo(destination);
        message.setSubject("Código para recuperar tu cuenta de LimaMultiServ");
        message.setText("Tu código de recuperación es " + code
                + ". Vence en 10 minutos. Si no solicitaste este código, ignora este mensaje.");
        mailSender.send(message);
    }

    public void sendSms(String destination, String code) {
        String path = "https://api.twilio.com/2010-04-01/Accounts/"
                + twilioAccountSid + "/Messages.json";
        String body = "To=" + encode(destination) + "&From=" + encode(twilioFromNumber)
                + "&Body=" + encode("Código LimaMultiServ: " + code + ". Vence en 10 minutos.");
        String credentials = Base64.getEncoder().encodeToString(
                (twilioAccountSid + ":" + twilioAuthToken).getBytes(StandardCharsets.UTF_8));
        HttpRequest request = HttpRequest.newBuilder(URI.create(path))
                .header("Authorization", "Basic " + credentials)
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();
        try {
            HttpResponse<String> response = httpClient.send(
                    request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new IllegalStateException("Twilio rechazó el envío del código.");
            }
        } catch (IOException error) {
            throw new IllegalStateException("No se pudo conectar con Twilio.", error);
        } catch (InterruptedException error) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Se interrumpió el envío del SMS.", error);
        }
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
