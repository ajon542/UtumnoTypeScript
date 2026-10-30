const path = require("path");
const HtmlWebpackPlugin = require("html-webpack-plugin");
const CopyWebpackPlugin = require("copy-webpack-plugin");
const webpack = require("webpack");

module.exports = {
    entry: "./src/index.ts",

    output: {
        filename: "bundle.js",
        path: path.resolve(__dirname, "dist"),
        clean: true
    },

    resolve: {
        extensions: [".ts", ".js"]
    },

    module: {
        rules: [
            {
                test: /\.ts$/,
                use: "ts-loader",
                exclude: /node_modules/
            }
        ]
    },

    plugins: [
        new webpack.DefinePlugin({ __UTUMNO_DEV__: JSON.stringify(process.env.NODE_ENV !== "production") }),
        new HtmlWebpackPlugin({
            template: "./public/index.html"
        }),

        new CopyWebpackPlugin({
            patterns: [
                {
                    from: "./public/assets",
                    to: "assets",
                    noErrorOnMissing: true
                }
            ]
        })
    ],

    devServer: {
        static: "./dist",
        hot: true,
        port: 8080
    },

    devtool: "source-map"
};