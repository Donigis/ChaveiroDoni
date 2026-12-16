package com.chaveiropro.celular;

import android.content.Context;
import android.os.Build;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.Settings;
import android.webkit.WebView;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.util.Collections;
import java.util.Enumeration;

/** O que o aplicativo precisa do Android e nao existe pronto: nome do aparelho, rede Wi-Fi e impressao. */
@CapacitorPlugin(name = "Aparelho")
public class AparelhoPlugin extends Plugin {

    @PluginMethod
    public void info(PluginCall call) {
        JSObject r = new JSObject();
        r.put("nome", nomeDoAparelho());
        r.put("ips", enderecos());
        call.resolve(r);
    }

    @PluginMethod
    public void imprimir(PluginCall call) {
        String nome = call.getString("nome", "Chaveiro Pro");
        getActivity().runOnUiThread(() -> {
            try {
                PrintManager gerente = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                if (gerente == null) {
                    call.reject("este aparelho nao tem servico de impressao");
                    return;
                }
                WebView tela = getBridge().getWebView();
                gerente.print(nome, tela.createPrintDocumentAdapter(nome), new PrintAttributes.Builder().build());
                call.resolve();
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    private String nomeDoAparelho() {
        String nome = null;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N_MR1) {
            nome = Settings.Global.getString(getContext().getContentResolver(), Settings.Global.DEVICE_NAME);
        }
        if (nome == null || nome.trim().isEmpty()) {
            nome = Build.MANUFACTURER + " " + Build.MODEL;
        }
        return nome.trim();
    }

    private JSArray enderecos() {
        JSArray lista = new JSArray();
        try {
            Enumeration<NetworkInterface> redes = NetworkInterface.getNetworkInterfaces();
            if (redes == null) return lista;
            for (NetworkInterface rede : Collections.list(redes)) {
                if (!rede.isUp() || rede.isLoopback()) continue;
                for (InetAddress ip : Collections.list(rede.getInetAddresses())) {
                    if (ip instanceof Inet4Address && ip.isSiteLocalAddress()) {
                        JSObject o = new JSObject();
                        o.put("rede", rede.getName());
                        o.put("ip", ip.getHostAddress());
                        lista.put(o);
                    }
                }
            }
        } catch (Exception e) {
            // Sem rede: devolve a lista vazia
        }
        return lista;
    }
}
