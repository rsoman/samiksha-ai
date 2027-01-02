import { Logger, Module } from "@nestjs/common";
import { BookMirror } from "./adapters/book-mirror.js";
import { GutenbergMirror } from "./adapters/gutenberg-mirror.js";
import { DnsHostResolver, HostResolver } from "./adapters/host-resolver.js";
import { HttpsClient, NodeHttpsClient } from "./adapters/https-client.js";
import { MirrorDownloader } from "./adapters/mirror-downloader.js";
import { BookFetchService } from "./use-cases/book-fetch.service.js";

/** The summary feature: today it offers the book fetch. */
@Module({
  providers: [
    Logger,
    BookFetchService,
    MirrorDownloader,
    { provide: BookMirror, useClass: GutenbergMirror },
    { provide: HostResolver, useClass: DnsHostResolver },
    { provide: HttpsClient, useFactory: () => new NodeHttpsClient() },
  ],
  exports: [BookFetchService],
})
export class SummariesModule {}
