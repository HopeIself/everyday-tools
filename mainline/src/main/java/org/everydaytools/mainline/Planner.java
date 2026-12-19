package org.everydaytools.mainline;

import java.io.*;

final class Planner {
    static String read(InputStream stream,int limit)throws IOException{
        try(InputStream in=stream;ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buf=new byte[8192];
            int n;
            while((n=in.read(buf))!=-1){if(out.size()+n>limit)throw new IOException("size");out.write(buf,0,n);}
            return out.toString("UTF-8");
        }
    }
}
